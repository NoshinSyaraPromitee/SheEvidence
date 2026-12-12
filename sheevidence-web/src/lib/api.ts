import { USE_MOCK } from "./config";
import { httpApi } from "./httpApi";
import { mockApi } from "./mockApi";
import type {
  Artifacts,
  ConsentPurpose,
  Country,
  EvidenceItem,
  Incident,
  IncidentInput,
  OcrArtifact,
  Resource,
  ReviewStatus,
  TimelineArtifact,
  TimelineEvent,
} from "./types";

export interface Api {
  listIncidents(): Promise<Incident[]>;
  createIncident(input: IncidentInput): Promise<Incident>;
  getIncident(id: string): Promise<Incident>;
  updateIncident(id: string, patch: Partial<IncidentInput>): Promise<Incident>;
  deleteIncident(id: string): Promise<void>;

  listEvidence(incidentId: string): Promise<EvidenceItem[]>;
  uploadEvidence(incidentId: string, file: File, clientSha256: string): Promise<EvidenceItem>;
  getEvidenceUrl(evidenceId: string): Promise<string>;

  processIncident(incidentId: string): Promise<void>;
  getArtifacts(incidentId: string): Promise<Artifacts>;
  updateOcr(id: string, editedText: string, status: ReviewStatus): Promise<OcrArtifact>;
  updateTimeline(
    id: string,
    events: TimelineEvent[],
    summary: string,
    summaryStatus: ReviewStatus,
  ): Promise<TimelineArtifact>;

  // Returns a PDF blob from the server, or null in mock mode (browser print is used instead).
  exportReport(incidentId: string, country: Country): Promise<Blob | null>;

  listResources(country: Country): Promise<Resource[]>;
  hasConsent(purpose: ConsentPurpose): Promise<boolean>;
  recordConsent(purpose: ConsentPurpose): Promise<void>;
}

export const api: Api = USE_MOCK ? mockApi : httpApi;