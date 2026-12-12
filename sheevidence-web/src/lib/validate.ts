import type { TimelineEvent } from "./types";

export function normalize(s: string): string {
  return s.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
}

// Client-side mirror of the server rule: an event is kept only if its
// quoted_span appears verbatim (whitespace-insensitive) in the source OCR text.
export function splitGrounded(
  events: TimelineEvent[],
  ocrByEvidence: Record<string, string>,
): { kept: TimelineEvent[]; rejected: TimelineEvent[] } {
  const kept: TimelineEvent[] = [];
  const rejected: TimelineEvent[] = [];
  for (const e of events) {
    const src = ocrByEvidence[e.source_evidence_id];
    const span = normalize(e.quoted_span);
    if (src && span.length > 0 && normalize(src).includes(span)) kept.push(e);
    else rejected.push(e);
  }
  return { kept, rejected };
}