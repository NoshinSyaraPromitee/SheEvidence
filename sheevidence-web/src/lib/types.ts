// Shared API contract. Keep in sync with Alisba's FastAPI schemas.
export type Category =
  | "harassment"
  | "threats"
  | "digital_abuse"
  | "fraud"
  | "workplace"
  | "other";

export const CATEGORIES: Category[] = [
  "harassment",
  "threats",
  "digital_abuse",
  "fraud",
  "workplace",
  "other",
];

export type DatePrecision = "exact" | "approximate" | "unknown";
export type ReviewStatus = "needs_review" | "approved" | "removed";
export type Country = "BD" | "PK";

export interface Incident {
  id: string;
  owner_user_id: string;
  title: string;
  category: Category;
  narrative: string;
  occurred_at: string | null; // YYYY-MM-DD
  date_precision: DatePrecision;
  status: "draft" | "ready";
  region_code: Region | null; // broad division only, for anonymised community stats
  share_anonymized: boolean; // opt-in to community insights
  involved_accounts: string[]; // accounts/handles as identified by the user
  created_at: string;
  updated_at: string;
}

export interface IncidentInput {
  title: string;
  category: Category;
  narrative: string;
  occurred_at: string | null;
  date_precision: DatePrecision;
  region_code?: Region | null;
  share_anonymized?: boolean;
  involved_accounts?: string[];
}

// Broad Bangladesh divisions only: never anything finer, to prevent identification.
export const REGIONS = [
  "dhaka",
  "chattogram",
  "rajshahi",
  "khulna",
  "barishal",
  "sylhet",
  "rangpur",
  "mymensingh",
] as const;
export type Region = (typeof REGIONS)[number];

export interface EvidenceItem {
  id: string;
  incident_id: string;
  original_filename: string;
  mime: string;
  size: number;
  sha256_client: string;
  sha256_server: string | null;
  uploaded_at: string;
}

export interface OcrArtifact {
  id: string;
  incident_id: string;
  evidence_id: string;
  artifact_type: "ocr";
  model_version: string;
  text: string; // machine output, never overwritten
  edited_text: string | null; // user correction
  review_status: ReviewStatus;
  created_at: string;
}

export interface TimelineEvent {
  id: string;
  event: string;
  date: string | null;
  precision: DatePrecision;
  source_evidence_id: string;
  quoted_span: string;
  review_status: ReviewStatus;
}

export interface TimelineArtifact {
  id: string;
  incident_id: string;
  artifact_type: "timeline";
  model_version: string;
  events: TimelineEvent[];
  rejected_count: number;
  summary: string;
  summary_status: ReviewStatus;
  created_at: string;
}

export interface Artifacts {
  ocr: OcrArtifact[];
  timeline: TimelineArtifact | null;
}

export type ResourceCategory =
  | "emergency"
  | "police"
  | "cybercrime"
  | "legal_aid"
  | "support";

export interface Resource {
  id: string;
  country: Country;
  category: ResourceCategory;
  organization: string;
  purpose: string;
  contact: string;
  url: string | null;
  source_url: string;
  verified_at: string; // YYYY-MM-DD
}

export type ConsentPurpose = "ai_processing";

export interface User {
  id: string;
  email: string;
}
// ---------- Evidence Integrity Passport ----------
export type CustodyAction =
  | "uploaded"
  | "hash_verified"
  | "hash_mismatch"
  | "ocr_extracted"
  | "timeline_drafted"
  | "report_exported"
  | "manifest_exported"
  | "shared"
  | "share_revoked"
  | "viewed_via_share";

export interface CustodyEvent {
  id: string;
  evidence_id: string;
  incident_id: string;
  action: CustodyAction;
  at: string;
  detail: string | null;
}

export interface IntegrityManifest {
  manifest_version: "1";
  generated_at: string;
  incident_ref: string;
  hash_algorithm: "SHA-256";
  files: {
    evidence_id: string;
    original_filename: string;
    mime: string;
    size_bytes: number;
    sha256: string;
    uploaded_at: string;
    history: { action: CustodyAction; at: string; detail: string | null }[];
  }[];
  how_to_verify: string;
  limitations: string;
}

// ---------- Evidence Gap Detector ----------
export type GapKind = "threat_no_message" | "date_unclear" | "witness_no_account" | "timeline_gap" | "money_no_record" | "no_evidence";
export interface Gap {
  kind: GapKind;
  detail: string | null; // e.g. "2026-11-14 to 2026-12-02"
}

// ---------- Case Journey Tracker ----------
export type JourneyStage =
  | "prepared"
  | "submitted"
  | "reference_added"
  | "follow_up"
  | "response"
  | "closed"
  | "unresolved";
export const JOURNEY_STAGES: JourneyStage[] = [
  "prepared",
  "submitted",
  "reference_added",
  "follow_up",
  "response",
  "closed",
  "unresolved",
];
export interface JourneyStep {
  stage: JourneyStage;
  at: string;
  note: string;
}
export interface CaseJourney {
  incident_id: string;
  steps: JourneyStep[];
  reference_no: string;
  submitted_to: string;
  follow_up_on: string | null; // YYYY-MM-DD
}

// ---------- Trusted Circle ----------
export interface Share {
  id: string;
  incident_id: string;
  evidence_ids: string[];
  recipient_label: string; // e.g. "Lawyer" - no contact details stored
  token: string;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
  access_log: { at: string }[];
}
export interface SharedView {
  recipient_label: string;
  expires_at: string;
  files: { id: string; original_filename: string; mime: string; size: number; sha256: string; uploaded_at: string; url: string }[];
}

// ---------- Witness Contribution Portal ----------
export interface WitnessInvite {
  id: string;
  incident_id: string;
  label: string;
  token: string;
  expires_at: string;
  used_at: string | null;
  created_at: string;
}
export interface WitnessStatement {
  id: string;
  invite_id: string;
  incident_id: string;
  witness_name: string | null;
  statement: string;
  files: { id: string; original_filename: string; mime: string; size: number; sha256: string }[];
  submitted_at: string;
}

// ---------- Pattern finder (own records only) ----------
export type PatternKind = "repeated_contact" | "threats_increasing" | "same_account" | "financial_requests";
export interface Pattern {
  kind: PatternKind;
  incident_ids: string[];
  detail: string;
}

// ---------- Community insights (aggregated, thresholded) ----------
export interface CommunityBucket {
  label: string; // category or region
  count: number | null; // null = below threshold, hidden
}
export interface CommunityInsights {
  threshold: number;
  by_category: CommunityBucket[];
  by_region: CommunityBucket[];
  updated_at: string;
}

// ---------- Scam Pattern Explainer ----------
export type ScamSignal =
  | "advance_payment"
  | "unclear_employer"
  | "unrealistic_pay"
  | "sensitive_documents"
  | "pressure"
  | "off_platform";
export interface ScamFinding {
  signal: ScamSignal;
  quote: string;
}
