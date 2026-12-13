import { USE_MOCK } from "./config";
import { httpApi } from "./httpApi";
import { mockApi } from "./mockApi";
import type {
  Artifacts,
  CaseJourney,
  CommunityInsights,
  ConsentPurpose,
  Country,
  CustodyEvent,
  EvidenceItem,
  Gap,
  Incident,
  IncidentInput,
  IntegrityManifest,
  OcrArtifact,
  Pattern,
  Resource,
  ReviewStatus,
  ScamFinding,
  Share,
  SharedView,
  TimelineArtifact,
  TimelineEvent,
  WitnessInvite,
  WitnessStatement,
} from "./types";

export interface WitnessSubmission {
  witness_name: string | null;
  statement: string;
  files: File[];
}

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

  // Evidence Integrity Passport
  listCustody(incidentId: string): Promise<CustodyEvent[]>;
  getManifest(incidentId: string): Promise<IntegrityManifest>; // also logs "manifest_exported"

  // Evidence Gap Detector (suggests questions, never fills in facts)
  detectGaps(incidentId: string): Promise<Gap[]>;

  // Case Journey Tracker
  getJourney(incidentId: string): Promise<CaseJourney>;
  saveJourney(journey: CaseJourney): Promise<CaseJourney>;
  countDueFollowUps(): Promise<number>;

  // Trusted Circle
  listShares(incidentId: string): Promise<Share[]>;
  createShare(incidentId: string, evidenceIds: string[], recipientLabel: string, hours: number): Promise<Share>;
  revokeShare(shareId: string): Promise<void>;
  openShare(token: string): Promise<SharedView>; // public, no sign-in

  // Witness Contribution Portal
  listWitnessInvites(incidentId: string): Promise<WitnessInvite[]>;
  createWitnessInvite(incidentId: string, label: string, hours: number): Promise<WitnessInvite>;
  listWitnessStatements(incidentId: string): Promise<WitnessStatement[]>;
  getWitnessFileUrl(fileId: string): Promise<string>;
  checkWitnessInvite(token: string): Promise<{ label: string; expires_at: string }>; // public
  submitWitnessStatement(token: string, s: WitnessSubmission): Promise<void>; // public, one time

  // Insights
  findPatterns(): Promise<Pattern[]>; // own records only
  getCommunityInsights(): Promise<CommunityInsights>;
  explainScam(text: string): Promise<ScamFinding[]>;
}

export const api: Api = USE_MOCK ? mockApi : httpApi;
