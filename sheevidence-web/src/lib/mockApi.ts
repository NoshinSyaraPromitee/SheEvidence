// Browser-only backend with the same shapes as the FastAPI contract.
// Used until Alisba's endpoints are live (VITE_USE_MOCK=true).
import type { Api } from "./api";
import { MOCK_RESOURCES } from "../data/resources";
import { buildManifest, detectGaps, explainScam, findPatterns } from "./analysis";
import { ApiError } from "./errors";
import { sha256File } from "./hash";
import { delFile, getFile, putFile } from "./idb";
import type {
  CaseJourney,
  CommunityBucket,
  ConsentPurpose,
  CustodyAction,
  CustodyEvent,
  DatePrecision,
  EvidenceItem,
  Incident,
  OcrArtifact,
  Share,
  TimelineArtifact,
  TimelineEvent,
  WitnessInvite,
  WitnessStatement,
} from "./types";
import { CATEGORIES, REGIONS } from "./types";
import { splitGrounded } from "./validate";

interface DB {
  incidents: Incident[];
  evidence: EvidenceItem[];
  ocr: OcrArtifact[];
  timelines: TimelineArtifact[];
  consents: { user_id: string; purpose: ConsentPurpose }[];
  custody: CustodyEvent[];
  journeys: CaseJourney[];
  shares: Share[];
  invites: WitnessInvite[];
  statements: WitnessStatement[];
}

const EMPTY: DB = {
  incidents: [],
  evidence: [],
  ocr: [],
  timelines: [],
  consents: [],
  custody: [],
  journeys: [],
  shares: [],
  invites: [],
  statements: [],
};

const KEY = "notes-local-db";
const MODEL = "mock-ocr-v0 (demo only)";

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    // Spread over EMPTY so data saved by older versions still loads.
    if (raw) return { ...EMPTY, ...(JSON.parse(raw) as Partial<DB>) };
  } catch {
    /* corrupted storage: start fresh */
  }
  return structuredClone(EMPTY);
}
function save(db: DB) {
  localStorage.setItem(KEY, JSON.stringify(db));
}
const now = () => new Date().toISOString();
const hoursFromNow = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
const token = () => crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");

function logCustody(db: DB, evidenceIds: string[], incidentId: string, action: CustodyAction, detail: string | null = null) {
  for (const evidence_id of evidenceIds) {
    db.custody.push({ id: crypto.randomUUID(), evidence_id, incident_id: incidentId, action, at: now(), detail });
  }
}

function ocrTextFor(db: DB, incidentId: string): string {
  return db.ocr
    .filter((o) => o.incident_id === incidentId)
    .map((o) => o.edited_text ?? o.text)
    .join("\n");
}

// Same message for missing, expired, revoked or used links, so tokens can't be probed.
const LINK_GONE = "This link is not available.";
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
      region_code: null,
      share_anonymized: false,
      involved_accounts: [],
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
    db.custody = db.custody.filter((c) => c.incident_id !== id);
    db.journeys = db.journeys.filter((j) => j.incident_id !== id);
    db.shares = db.shares.filter((x) => x.incident_id !== id);
    db.invites = db.invites.filter((x) => x.incident_id !== id);
    db.statements = db.statements.filter((x) => x.incident_id !== id);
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
    logCustody(db, [id], incidentId, "uploaded", `${file.name} (${file.type})`);
    logCustody(db, [id], incidentId, serverHash === clientSha256 ? "hash_verified" : "hash_mismatch");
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
    logCustody(db, evidence.map((e) => e.id), incidentId, "ocr_extracted", MODEL);
    logCustody(db, evidence.map((e) => e.id), incidentId, "timeline_drafted", MODEL);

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

  async exportReport(incidentId) {
    const db = load();
    ownedIncident(db, incidentId);
    const ids = db.evidence.filter((e) => e.incident_id === incidentId).map((e) => e.id);
    logCustody(db, ids, incidentId, "report_exported");
    save(db);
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

  async listCustody(incidentId) {
    const db = load();
    ownedIncident(db, incidentId);
    return db.custody.filter((c) => c.incident_id === incidentId).sort((a, b) => a.at.localeCompare(b.at));
  },

  async getManifest(incidentId) {
    const db = load();
    const inc = ownedIncident(db, incidentId);
    const evidence = db.evidence.filter((e) => e.incident_id === incidentId);
    logCustody(db, evidence.map((e) => e.id), incidentId, "manifest_exported");
    save(db);
    return buildManifest(inc, evidence, db.custody);
  },

  async detectGaps(incidentId) {
    await delay(400);
    const db = load();
    const inc = ownedIncident(db, incidentId);
    return detectGaps(
      inc,
      db.evidence.filter((e) => e.incident_id === incidentId),
      ocrTextFor(db, incidentId),
      db.timelines.find((t) => t.incident_id === incidentId)?.events ?? [],
      db.statements.filter((s) => s.incident_id === incidentId),
    );
  },

  async getJourney(incidentId) {
    const db = load();
    ownedIncident(db, incidentId);
    return (
      db.journeys.find((j) => j.incident_id === incidentId) ?? {
        incident_id: incidentId,
        steps: [],
        reference_no: "",
        submitted_to: "",
        follow_up_on: null,
      }
    );
  },

  async saveJourney(journey) {
    const db = load();
    ownedIncident(db, journey.incident_id);
    db.journeys = [...db.journeys.filter((j) => j.incident_id !== journey.incident_id), journey];
    save(db);
    return journey;
  },

  async countDueFollowUps() {
    const db = load();
    const uid = mockUserId();
    const today = now().slice(0, 10);
    const mine = new Set(db.incidents.filter((i) => i.owner_user_id === uid).map((i) => i.id));
    return db.journeys.filter((j) => {
      const last = j.steps[j.steps.length - 1]?.stage;
      return mine.has(j.incident_id) && j.follow_up_on && j.follow_up_on <= today && last !== "closed" && last !== "unresolved";
    }).length;
  },

  async listShares(incidentId) {
    const db = load();
    ownedIncident(db, incidentId);
    return db.shares.filter((x) => x.incident_id === incidentId).sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async createShare(incidentId, evidenceIds, recipientLabel, hours) {
    const db = load();
    ownedIncident(db, incidentId);
    const valid = evidenceIds.filter((id) => db.evidence.some((e) => e.id === id && e.incident_id === incidentId));
    if (valid.length === 0) throw new ApiError(400, "Choose at least one file");
    const share: Share = {
      id: crypto.randomUUID(),
      incident_id: incidentId,
      evidence_ids: valid,
      recipient_label: recipientLabel.trim() || "Trusted person",
      token: token(),
      expires_at: hoursFromNow(Math.min(Math.max(hours, 1), 24 * 30)),
      revoked_at: null,
      created_at: now(),
      access_log: [],
    };
    db.shares.push(share);
    logCustody(db, valid, incidentId, "shared", share.recipient_label);
    save(db);
    return share;
  },

  async revokeShare(shareId) {
    const db = load();
    const share = db.shares.find((x) => x.id === shareId);
    if (!share) throw new ApiError(404, "Not found");
    ownedIncident(db, share.incident_id);
    share.revoked_at = now();
    logCustody(db, share.evidence_ids, share.incident_id, "share_revoked", share.recipient_label);
    save(db);
  },

  async openShare(tok) {
    await delay();
    const db = load();
    const share = db.shares.find((x) => x.token === tok);
    if (!share || share.revoked_at || share.expires_at < now()) throw new ApiError(404, LINK_GONE);
    share.access_log.push({ at: now() });
    logCustody(db, share.evidence_ids, share.incident_id, "viewed_via_share", share.recipient_label);
    save(db);
    const files = await Promise.all(
      db.evidence
        .filter((e) => share.evidence_ids.includes(e.id))
        .map(async (e) => {
          const blob = await getFile(e.id);
          return {
            id: e.id,
            original_filename: e.original_filename,
            mime: e.mime,
            size: e.size,
            sha256: e.sha256_server ?? e.sha256_client,
            uploaded_at: e.uploaded_at,
            url: blob ? URL.createObjectURL(blob) : "",
          };
        }),
    );
    return { recipient_label: share.recipient_label, expires_at: share.expires_at, files };
  },

  async listWitnessInvites(incidentId) {
    const db = load();
    ownedIncident(db, incidentId);
    return db.invites.filter((x) => x.incident_id === incidentId);
  },

  async createWitnessInvite(incidentId, label, hours) {
    const db = load();
    ownedIncident(db, incidentId);
    const invite: WitnessInvite = {
      id: crypto.randomUUID(),
      incident_id: incidentId,
      label: label.trim() || "Witness",
      token: token(),
      expires_at: hoursFromNow(Math.min(Math.max(hours, 1), 24 * 14)),
      used_at: null,
      created_at: now(),
    };
    db.invites.push(invite);
    save(db);
    return invite;
  },

  async listWitnessStatements(incidentId) {
    const db = load();
    ownedIncident(db, incidentId);
    return db.statements.filter((x) => x.incident_id === incidentId);
  },

  async getWitnessFileUrl(fileId) {
    const db = load();
    const st = db.statements.find((s) => s.files.some((f) => f.id === fileId));
    if (!st) throw new ApiError(404, "Not found");
    ownedIncident(db, st.incident_id);
    const blob = await getFile(fileId);
    if (!blob) throw new ApiError(404, "File missing from this browser");
    return URL.createObjectURL(blob);
  },

  async checkWitnessInvite(tok) {
    await delay();
    const inv = load().invites.find((x) => x.token === tok);
    if (!inv || inv.used_at || inv.expires_at < now()) throw new ApiError(404, LINK_GONE);
    return { label: inv.label, expires_at: inv.expires_at };
  },

  async submitWitnessStatement(tok, sub) {
    const db = load();
    const inv = db.invites.find((x) => x.token === tok);
    if (!inv || inv.used_at || inv.expires_at < now()) throw new ApiError(404, LINK_GONE);
    if (!sub.statement.trim() && sub.files.length === 0) throw new ApiError(400, "Write a statement or add a file");
    const files = [];
    for (const f of sub.files) {
      const id = crypto.randomUUID();
      await putFile(id, f);
      files.push({ id, original_filename: f.name, mime: f.type, size: f.size, sha256: await sha256File(f) });
    }
    db.statements.push({
      id: crypto.randomUUID(),
      invite_id: inv.id,
      incident_id: inv.incident_id,
      witness_name: sub.witness_name?.trim() || null,
      statement: sub.statement.trim(),
      files,
      submitted_at: now(),
    });
    inv.used_at = now(); // one-time link
    save(db);
  },

  async findPatterns() {
    await delay(400);
    const db = load();
    const uid = mockUserId();
    const mine = db.incidents.filter((i) => i.owner_user_id === uid);
    const textById = Object.fromEntries(mine.map((i) => [i.id, ocrTextFor(db, i.id)]));
    return findPatterns(mine, textById);
  },

  async getCommunityInsights() {
    await delay(300);
    const THRESHOLD = 5;
    const opted = load().incidents.filter((i) => i.share_anonymized);
    // Synthetic baseline so the demo has numbers; a real server counts only opted-in reports.
    const base: Record<string, number> = { harassment: 14, threats: 9, digital_abuse: 11, fraud: 17, workplace: 6, other: 3, dhaka: 21, chattogram: 12, rajshahi: 4, khulna: 6, barishal: 2, sylhet: 5, rangpur: 3, mymensingh: 1 };
    const count = (key: string, match: (i: Incident) => boolean): CommunityBucket => {
      const n = (base[key] ?? 0) + opted.filter(match).length;
      return { label: key, count: n >= THRESHOLD ? n : null };
    };
    return {
      threshold: THRESHOLD,
      by_category: CATEGORIES.map((c) => count(c, (i) => i.category === c)),
      by_region: REGIONS.map((r) => count(r, (i) => i.region_code === r)),
      updated_at: now(),
    };
  },

  async explainScam(text) {
    await delay(300);
    return explainScam(text);
  },
};
