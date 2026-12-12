import type { Api } from "./api";
import { API_URL, CONSENT_VERSION } from "./config";
import { ApiError } from "./errors";
import { getAccessToken } from "./supabase";
import type {
  Artifacts,
  OcrArtifact,
  ReviewStatus,
  TimelineArtifact,
  TimelineEvent,
} from "./types";

// Every request carries the Supabase JWT; FastAPI verifies it and checks ownership.
async function req<T>(path: string, init: RequestInit = {}, raw = false): Promise<T> {
  const token = await getAccessToken();
  if (!token) throw new ApiError(401, "Not signed in");
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  const res = await fetch(`${API_URL}/api/v1${path}`, { ...init, headers });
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
  if (raw) return (await res.blob()) as T;
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

type RawArtifact =
  | (Omit<OcrArtifact, "text" | "edited_text"> & { content: { text: string; edited_text?: string | null } })
  | (Omit<TimelineArtifact, "events" | "summary" | "rejected_count" | "summary_status"> & {
      content: {
        events: TimelineEvent[];
        summary: string;
        rejected_count: number;
        summary_status?: ReviewStatus;
      };
    });

function mapArtifacts(list: RawArtifact[]): Artifacts {
  const ocr: OcrArtifact[] = [];
  let timeline: TimelineArtifact | null = null;
  for (const a of list) {
    if (a.artifact_type === "ocr") {
      const { content, ...rest } = a;
      ocr.push({ ...rest, text: content.text, edited_text: content.edited_text ?? null });
    } else if (a.artifact_type === "timeline") {
      const { content, ...rest } = a;
      timeline = {
        ...rest,
        events: content.events,
        summary: content.summary,
        rejected_count: content.rejected_count,
        summary_status: content.summary_status ?? "needs_review",
      };
    }
  }
  return { ocr, timeline };
}

export const httpApi: Api = {
  listIncidents: () => req("/incidents"),
  createIncident: (input) => req("/incidents", { method: "POST", body: JSON.stringify(input) }),
  getIncident: (id) => req(`/incidents/${id}`),
  updateIncident: (id, patch) => req(`/incidents/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteIncident: (id) => req(`/incidents/${id}`, { method: "DELETE" }),

  listEvidence: (incidentId) => req(`/incidents/${incidentId}/evidence`),
  uploadEvidence: (incidentId, file, clientSha256) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("client_sha256", clientSha256);
    return req(`/incidents/${incidentId}/evidence`, {
      method: "POST",
      body: fd,
      headers: { "Idempotency-Key": `${incidentId}:${clientSha256}` },
    });
  },
  getEvidenceUrl: async (evidenceId) => (await req<{ url: string }>(`/evidence/${evidenceId}`)).url,

  processIncident: async (incidentId) => {
    await req(`/incidents/${incidentId}/process`, { method: "POST" });
  },
  getArtifacts: async (incidentId) => mapArtifacts(await req<RawArtifact[]>(`/incidents/${incidentId}/artifacts`)),
  updateOcr: async (id, editedText, status) =>
    mapArtifacts([
      await req<RawArtifact>(`/artifacts/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ content: { edited_text: editedText }, review_status: status }),
      }),
    ]).ocr[0],
  updateTimeline: async (id, events, summary, summaryStatus) =>
    mapArtifacts([
      await req<RawArtifact>(`/artifacts/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ content: { events, summary, summary_status: summaryStatus } }),
      }),
    ]).timeline as TimelineArtifact,

  exportReport: (incidentId, country) =>
    req<Blob>(
      `/incidents/${incidentId}/reports`,
      { method: "POST", body: JSON.stringify({ country, template: "default" }) },
      true,
    ),

  listResources: (country) => req(`/resources?country=${country}`),
  hasConsent: async (purpose) => (await req<{ granted: boolean }>(`/consent?purpose=${purpose}`)).granted,
  recordConsent: async (purpose) => {
    await req("/consent", { method: "POST", body: JSON.stringify({ purpose, version: CONSENT_VERSION }) });
  },
};