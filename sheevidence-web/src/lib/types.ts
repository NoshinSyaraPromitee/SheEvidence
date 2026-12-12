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
  created_at: string;
  updated_at: string;
}

export interface IncidentInput {
  title: string;
  category: Category;
  narrative: string;
  occurred_at: string | null;
  date_precision: DatePrecision;
}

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