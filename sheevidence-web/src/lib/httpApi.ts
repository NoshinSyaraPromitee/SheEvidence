// Real backend client. Follows Alisba's API_CONTRACT.md; endpoints marked
// "PROPOSED" are not in that contract yet and are listed in API_CONTRACT_ADDITIONS.md.
import type { Api } from "./api";
import { API_URL, CONSENT_VERSION } from "./config";
import { ApiError } from "./errors";
import { getAccessToken } from "./supabase";
import type { EvidenceItem, OcrArtifact, ReviewStatus, TimelineArtifact, TimelineEvent } from "./types";

async function req<T>(path: string, init: RequestInit = {}, opts: { auth?: boolean } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (opts.auth !== false) {
    const token = await getAccessToken();
    if (!token) throw new ApiError(401, "Not signed in");
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  // Give up after a while instead of spinning forever; uploads get longer.
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), init.body instanceof FormData ? 180_000 : 90_000);
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api${path}`, { ...init, headers, signal: ctrl.signal });
  } catch (e) {
    const timedOut = (e as Error).name === "AbortError";
    throw new ApiError(0, timedOut ? "timeout" : "network", timedOut ? "timeout" : "network");
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const j = await res.json();
      msg = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail ?? j);
    } catch {
      /* non-JSON error */
    }
    throw new ApiError(res.status, msg);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

const post = <T>(path: string, body?: unknown, opts?: { auth?: boolean }) =>
  req<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) }, opts);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Contract shape of an uploaded evidence row.
interface RawEvidence {
  id: string;
  incident_id?: string;
  object_key: string;
  original_filename: string;
  mime: string;
  size_bytes: number;
  sha256: string;
  sha256_match: boolean;
  sha256_client?: string;
  created_at?: string;
}
const toEvidence = (r: RawEvidence, incidentId: string, clientHash?: string): EvidenceItem => ({
  id: r.id,
  incident_id: r.incident_id ?? incidentId,
  original_filename: r.original_filename,
  mime: r.mime,
  size: r.size_bytes,
  sha256_client: clientHash ?? r.sha256_client ?? r.sha256,
  sha256_server: r.sha256,
  uploaded_at: r.created_at ?? new Date().toISOString(),
});

interface RawOcr {
  artifact_id: string;
  evidence_id: string;
  status?: "processing" | "done" | "failed";
  text: string;
  edited_text?: string | null;
  review_status?: ReviewStatus;
  model: string;
  created_at?: string;
}
const toOcr = (r: RawOcr, incidentId: string): OcrArtifact => ({
  id: r.artifact_id,
  incident_id: incidentId,
  evidence_id: r.evidence_id,
  artifact_type: "ocr",
  model_version: r.model,
  text: r.text,
  edited_text: r.edited_text ?? null,
  review_status: r.review_status ?? "needs_review",
  created_at: r.created_at ?? new Date().toISOString(),
});

interface RawTimeline {
  artifact_id: string;
  events: TimelineEvent[];
  rejected?: unknown[];
  rejected_count?: number;
  summary?: string;
  summary_status?: ReviewStatus;
  model?: string;
  created_at?: string;
}
const toTimeline = (r: RawTimeline, incidentId: string): TimelineArtifact => ({
  id: r.artifact_id,
  incident_id: incidentId,
  artifact_type: "timeline",
  model_version: r.model ?? "",
  events: r.events.map((e) => ({ ...e, id: e.id ?? crypto.randomUUID(), review_status: e.review_status ?? "needs_review" })),
  rejected_count: r.rejected_count ?? r.rejected?.length ?? 0,
  summary: r.summary ?? "",
  summary_status: r.summary_status ?? "needs_review",
  created_at: r.created_at ?? new Date().toISOString(),
});

export const httpApi: Api = {
  listIncidents: () => req("/incidents"),
  createIncident: (input) => post("/incidents", input),
  getIncident: (id) => req(`/incidents/${id}`),
  updateIncident: (id, patch) => req(`/incidents/${id}`, { method: "PATCH", body: JSON.stringify(patch) }), // PROPOSED
  deleteIncident: async (id) => {
    await req(`/incidents/${id}`, { method: "DELETE" });
  },

  listEvidence: async (incidentId) =>
    (await req<RawEvidence[]>(`/incidents/${incidentId}/evidence`)).map((r) => toEvidence(r, incidentId)), // PROPOSED
  uploadEvidence: async (incidentId, file, clientSha256) => {
    const fd = new FormData();
    fd.append("file", file);
    const raw = await req<RawEvidence>(`/incidents/${incidentId}/evidence`, {
      method: "POST",
      body: fd,
      headers: { "X-Client-SHA256": clientSha256 },
    });
    return toEvidence(raw, incidentId, clientSha256);
  },
  getEvidenceUrl: async (evidenceId) => (await req<{ signed_url: string }>(`/evidence/${evidenceId}/url`)).signed_url,

  // OCR runs in the background: start one job per file, poll each artifact, then draft the timeline.
  processIncident: async (incidentId) => {
    const evidence = await httpApi.listEvidence(incidentId);
    const jobs = await Promise.all(
      evidence.map((e) => post<{ artifact_id: string }>(`/incidents/${incidentId}/ocr`, { evidence_id: e.id })),
    );
    const deadline = Date.now() + 180_000;
    for (const { artifact_id } of jobs) {
      for (;;) {
        const a = await req<RawOcr>(`/artifacts/${artifact_id}`);
        if (a.status === "done" || a.status === undefined) break;
        if (a.status === "failed") throw new ApiError(502, "Text extraction failed for one file");
        if (Date.now() > deadline) throw new ApiError(504, "Text extraction is taking too long. Try again later.");
        await sleep(3000);
      }
    }
    await post(`/incidents/${incidentId}/timeline`);
  },
  getArtifacts: async (incidentId) => {
    const [ocr, tl] = await Promise.all([
      req<RawOcr[]>(`/incidents/${incidentId}/ocr`), // PROPOSED: list OCR artifacts
      req<RawTimeline | TimelineEvent[]>(`/incidents/${incidentId}/timeline`).catch((e) => {
        if (e instanceof ApiError && e.status === 404) return null;
        throw e;
      }),
    ]);
    // Contract returns a bare events array; an object with artifact_id is needed to save edits.
    const timeline = tl === null ? null : Array.isArray(tl) ? { artifact_id: "", events: tl } : tl;
    return {
      ocr: ocr.map((o) => toOcr(o, incidentId)),
      timeline: timeline && timeline.events.length + (timeline.rejected_count ?? 0) > 0 ? toTimeline(timeline, incidentId) : null,
    };
  },
  updateOcr: async (id, editedText, status) => {
    const r = await req<RawOcr & { incident_id: string }>(`/artifacts/${id}`, {
      method: "PATCH", // PROPOSED
      body: JSON.stringify({ edited_text: editedText, review_status: status }),
    });
    return toOcr(r, r.incident_id);
  },
  updateTimeline: async (id, events, summary, summaryStatus) => {
    if (!id) throw new ApiError(400, "The server did not return a timeline id, so edits can't be saved yet.");
    const r = await req<RawTimeline & { incident_id: string }>(`/artifacts/${id}`, {
      method: "PATCH", // PROPOSED
      body: JSON.stringify({ events, summary, summary_status: summaryStatus }),
    });
    return toTimeline(r, r.incident_id);
  },

  exportReport: async (incidentId, country) => {
    const artifacts = await httpApi.getArtifacts(incidentId);
    const approved_fields = {
      country,
      narrative: true,
      summary: artifacts.timeline?.summary_status === "approved",
      event_ids: (artifacts.timeline?.events ?? []).filter((e) => e.review_status === "approved").map((e) => e.id),
    };
    const { download_url } = await post<{ export_id: string; download_url: string }>(`/incidents/${incidentId}/report`, {
      approved_fields,
    });
    const res = await fetch(download_url);
    if (!res.ok) throw new ApiError(res.status, "Could not download the report");
    return res.blob();
  },

  listResources: (country) => req(`/resources?country=${country}`),
  hasConsent: async (purpose) => (await req<{ granted: boolean }>(`/consent?purpose=${purpose}`)).granted, // PROPOSED
  recordConsent: async (purpose) => {
    await post("/consent", { purpose, version: CONSENT_VERSION }); // PROPOSED
  },

  // ---- Everything below is PROPOSED (see API_CONTRACT_ADDITIONS.md) ----
  listCustody: (incidentId) => req(`/incidents/${incidentId}/custody`),
  getManifest: (incidentId) => post(`/incidents/${incidentId}/manifest`),
  detectGaps: (incidentId) => post(`/incidents/${incidentId}/gaps`),

  getJourney: (incidentId) => req(`/incidents/${incidentId}/journey`),
  saveJourney: (j) => req(`/incidents/${j.incident_id}/journey`, { method: "PUT", body: JSON.stringify(j) }),
  countDueFollowUps: async () => (await req<{ due: number }>("/journeys/due")).due,

  listShares: (incidentId) => req(`/incidents/${incidentId}/shares`),
  createShare: (incidentId, evidenceIds, recipientLabel, hours) =>
    post(`/incidents/${incidentId}/shares`, { evidence_ids: evidenceIds, recipient_label: recipientLabel, expires_in_hours: hours }),
  revokeShare: async (shareId) => {
    await post(`/shares/${shareId}/revoke`);
  },
  openShare: (token) => req(`/public/shares/${token}`, {}, { auth: false }),

  listWitnessInvites: (incidentId) => req(`/incidents/${incidentId}/witness-invites`),
  createWitnessInvite: (incidentId, label, hours) =>
    post(`/incidents/${incidentId}/witness-invites`, { label, expires_in_hours: hours }),
  listWitnessStatements: (incidentId) => req(`/incidents/${incidentId}/witness-statements`),
  getWitnessFileUrl: async (fileId) => (await req<{ signed_url: string }>(`/witness-files/${fileId}/url`)).signed_url,
  checkWitnessInvite: (token) => req(`/public/witness/${token}`, {}, { auth: false }),
  submitWitnessStatement: async (token, s) => {
    const fd = new FormData();
    if (s.witness_name) fd.append("witness_name", s.witness_name);
    fd.append("statement", s.statement);
    for (const f of s.files) fd.append("files", f);
    await req(`/public/witness/${token}`, { method: "POST", body: fd }, { auth: false });
  },

  findPatterns: () => post("/patterns"),
  getCommunityInsights: () => req("/community/insights"),
  explainScam: (text) => post("/scam-explain", { text }),
};
