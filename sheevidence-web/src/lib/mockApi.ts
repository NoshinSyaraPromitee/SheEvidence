// Browser-only backend with the same shapes as the FastAPI contract.
// Used until Alisba's endpoints are live (VITE_USE_MOCK=true).
import type { Api } from "./api";
import { MOCK_RESOURCES } from "../data/resources";
import { ApiError } from "./errors";
import { sha256File } from "./hash";
import { delFile, getFile, putFile } from "./idb";
import type {
  ConsentPurpose,
  DatePrecision,
  EvidenceItem,
  Incident,
  OcrArtifact,
  TimelineArtifact,
  TimelineEvent,
} from "./types";
import { splitGrounded } from "./validate";

interface DB {
  incidents: Incident[];
  evidence: EvidenceItem[];
  ocr: OcrArtifact[];
  timelines: TimelineArtifact[];
  consents: { user_id: string; purpose: ConsentPurpose }[];
}

const KEY = "notes-local-db";
const MODEL = "mock-ocr-v0 (demo only)";

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DB;
  } catch {
    /* corrupted storage: start fresh */
  }
  return { incidents: [], evidence: [], ocr: [], timelines: [], consents: [] };
}
function save(db: DB) {
  localStorage.setItem(KEY, JSON.stringify(db));
}
const now = () => new Date().toISOString();
const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms));

export function mockUserId(): string {
  const raw = sessionStorage.getItem("mock-user");
  if (!raw) throw new ApiError(401, "Not signed in");
  return (JSON.parse(raw) as { id: string }).id;
}

function ownedIncident(db: DB, id: string): Incident {
  const inc = db.incidents.find((i) => i.id === id);
  // Same response for "missing" and "not yours" so ids can't be probed.
  if (!inc || inc.owner_user_id !== mockUserId()) throw new ApiError(404, "Incident not found");
  return inc;
}

// Synthetic sample text (no real person). Used when an image/PDF is "OCR'd" in mock mode.
const SAMPLE_OCR = [
  "[Synthetic demo text]",
  "12/11/2026 10:42 PM Unknown number: তুমি যদি টাকা না পাঠাও, ছবিগুলো সবাইকে পাঠিয়ে দেব।",
  "12/11/2026 10:45 PM Me: Please stop messaging me.",
  "14/11/2026 09:10 AM Unknown number: Last chance. Send 5000 taka by tonight.",
  "Around 20/11/2026 Same number called three times after midnight.",
].join("\n");

const DATE_RE = /^(around\s+)?(\d{1,2})\/(\d{1,2})\/(\d{4})(\s+\d{1,2}:\d{2}\s*(AM|PM)?)?\s*/i;

function extractEvents(text: string, evidenceId: string): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  for (const line of text.split("\n").map((l) => l.trim())) {
    const m = line.match(DATE_RE);
    if (!m) continue;
    const [, around, dd, mm, yyyy, time] = m;
    const precision: DatePrecision = around ? "approximate" : "exact";
    const date = `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}${time && !around ? ` ${time.trim()}` : ""}`;
    events.push({
      id: crypto.randomUUID(),
      event: line.slice(m[0].length),
      date,
      precision,
      source_evidence_id: evidenceId,
      quoted_span: line,
      review_status: "needs_review",
    });
  }
  return events;
}

export const mockApi: Api = {
  async listIncidents() {
    await delay();
    const uid = mockUserId();
    return load()
      .incidents.filter((i) => i.owner_user_id === uid)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async createIncident(input) {
    await delay();
    const db = load();
    const inc: Incident = {
      ...input,
      id: crypto.randomUUID(),
      owner_user_id: mockUserId(),
      status: "draft",
      created_at: now(),
      updated_at: now(),
    };
    db.incidents.push(inc);
    save(db);
    return inc;
  },

  async getIncident(id) {
    await delay(100);
    return ownedIncident(load(), id);
  },

  async updateIncident(id, patch) {
    const db = load();
    const inc = ownedIncident(db, id);
    Object.assign(inc, patch, { updated_at: now() });
    save(db);
    return inc;
  },

  async deleteIncident(id) {
    const db = load();
    ownedIncident(db, id);
    const files = db.evidence.filter((e) => e.incident_id === id);
    await Promise.all(files.map((f) => delFile(f.id)));
    db.incidents = db.incidents.filter((i) => i.id !== id);
    db.evidence = db.evidence.filter((e) => e.incident_id !== id);
    db.ocr = db.ocr.filter((o) => o.incident_id !== id);
    db.timelines = db.timelines.filter((t) => t.incident_id !== id);
    save(db);
  },

  async listEvidence(incidentId) {
    const db = load();
    ownedIncident(db, incidentId);
    return db.evidence.filter((e) => e.incident_id === incidentId);
  },

  async uploadEvidence(incidentId, file, clientSha256) {
    const db = load();
    ownedIncident(db, incidentId);
    const dup = db.evidence.find((e) => e.incident_id === incidentId && e.sha256_client === clientSha256);
    if (dup) return dup; // idempotent
    const id = crypto.randomUUID();
    await putFile(id, file);
    // "Server" re-hashes the stored bytes independently.
    const stored = await getFile(id);
    const serverHash = stored ? await sha256File(stored) : null;
    const item: EvidenceItem = {
      id,
      incident_id: incidentId,
      original_filename: file.name,
      mime: file.type,
      size: file.size,
      sha256_client: clientSha256,
      sha256_server: serverHash,
      uploaded_at: now(),
    };
    db.evidence.push(item);
    save(db);
    return item;
  },

  async getEvidenceUrl(evidenceId) {
    const db = load();
    const ev = db.evidence.find((e) => e.id === evidenceId);
    if (!ev) throw new ApiError(404, "Evidence not found");
    ownedIncident(db, ev.incident_id);
    const blob = await getFile(evidenceId);
    if (!blob) throw new ApiError(404, "File missing from this browser");
    return URL.createObjectURL(blob);
  },

  async processIncident(incidentId) {
    await delay(900);
    const db = load();
    ownedIncident(db, incidentId);
    const evidence = db.evidence.filter((e) => e.incident_id === incidentId);
    db.ocr = db.ocr.filter((o) => o.incident_id !== incidentId);
    db.timelines = db.timelines.filter((t) => t.incident_id !== incidentId);

    const ocrByEvidence: Record<string, string> = {};
    let candidates: TimelineEvent[] = [];
    for (const ev of evidence) {
      const text = SAMPLE_OCR;
      ocrByEvidence[ev.id] = text;
      db.ocr.push({
        id: crypto.randomUUID(),
        incident_id: incidentId,
        evidence_id: ev.id,
        artifact_type: "ocr",
        model_version: MODEL,
        text,
        edited_text: null,
        review_status: "needs_review",
        created_at: now(),
      });
      candidates = candidates.concat(extractEvents(text, ev.id));
    }

    // Deliberate ungrounded candidate to demo the source-validation rule.
    if (evidence[0]) {
      candidates.push({
        id: crypto.randomUUID(),
        event: "Sender said they know the user's home address",
        date: null,
        precision: "unknown",
        source_evidence_id: evidence[0].id,
        quoted_span: "I know where you live",
        review_status: "needs_review",
      });
    }

    const { kept, rejected } = splitGrounded(candidates, ocrByEvidence);
    const dated = kept.filter((k) => k.date).map((k) => k.date!.slice(0, 10)).sort();
    const summary =
      evidence.length === 0
        ? ""
        : `The user uploaded ${evidence.length} file(s). The extracted text contains ${kept.length} dated item(s)` +
          (dated.length ? ` between ${dated[0]} and ${dated[dated.length - 1]}` : "") +
          `. This draft is based only on the uploaded material and makes no judgement about any person.`;

    db.timelines.push({
      id: crypto.randomUUID(),
      incident_id: incidentId,
      artifact_type: "timeline",
      model_version: MODEL,
      events: kept,
      rejected_count: rejected.length,
      summary,
      summary_status: "needs_review",
      created_at: now(),
    });
    save(db);
  },

  async getArtifacts(incidentId) {
    const db = load();
    ownedIncident(db, incidentId);
    return {
      ocr: db.ocr.filter((o) => o.incident_id === incidentId),
      timeline: db.timelines.find((t) => t.incident_id === incidentId) ?? null,
    };
  },

  async updateOcr(id, editedText, status) {
    const db = load();
    const a = db.ocr.find((o) => o.id === id);
    if (!a) throw new ApiError(404, "Not found");
    ownedIncident(db, a.incident_id);
    a.edited_text = editedText;
    a.review_status = status;
    save(db);
    return a;
  },

  async updateTimeline(id, events, summary, summaryStatus) {
    const db = load();
    const tl = db.timelines.find((t) => t.id === id);
    if (!tl) throw new ApiError(404, "Not found");
    ownedIncident(db, tl.incident_id);
    tl.events = events;
    tl.summary = summary;
    tl.summary_status = summaryStatus;
    save(db);
    return tl;
  },

  async exportReport() {
    return null;
  },

  async listResources(country) {
    await delay(100);
    return MOCK_RESOURCES.filter((r) => r.country === country);
  },

  async hasConsent(purpose) {
    const uid = mockUserId();
    return load().consents.some((c) => c.user_id === uid && c.purpose === purpose);
  },

  async recordConsent(purpose) {
    const db = load();
    db.consents.push({ user_id: mockUserId(), purpose });
    save(db);
  },
};