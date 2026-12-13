# API contract additions (proposed by frontend)

Base path `/api`, `Authorization: Bearer <Supabase JWT>` on every route except `/api/public/*`.
Owner checks on every `{id}`: return **404** for both "missing" and "not yours".
The frontend already calls all of these (`src/lib/httpApi.ts`); the mock (`src/lib/mockApi.ts`) shows the exact behaviour.

## Gaps in the current contract (needed by existing screens)

| Call | Body / returns | Why |
|---|---|---|
| `PATCH /api/incidents/{id}` | ← partial incident → incident | Gap answers are appended to the narrative |
| `GET /api/incidents/{id}/evidence` | → `[{id, incident_id, object_key, original_filename, mime, size_bytes, sha256, sha256_client, sha256_match, created_at}]` | Evidence list |
| `GET /api/artifacts/{id}` | → `{artifact_id, evidence_id, status: "processing"\|"done"\|"failed", text, model}` | OCR polling (already in the note) |
| `GET /api/incidents/{id}/ocr` | → list of the above | OCR review page |
| `GET /api/incidents/{id}/timeline` | → `{artifact_id, events, rejected_count, summary, summary_status}` | **Object, not a bare array**: saving edits needs `artifact_id` |
| `PATCH /api/artifacts/{id}` | ← `{edited_text, review_status}` (OCR) or `{events, summary, summary_status}` (timeline) → artifact + `incident_id` | User review; never overwrite the machine `text` |
| `GET /api/consent?purpose=ai_processing` / `POST /api/consent` | → `{granted}` / ← `{purpose, version}` | AI consent |

Incident create/read also carries `region_code` (one of 8 BD divisions or null), `share_anonymized` (bool, default false), `involved_accounts` (string[]).

## 1. Evidence Integrity Passport

| Call | Returns |
|---|---|
| `GET /api/incidents/{id}/custody` | `[{id, evidence_id, incident_id, action, at, detail}]` sorted by `at` |
| `POST /api/incidents/{id}/manifest` | `IntegrityManifest` (see `types.ts`), and logs `manifest_exported` |

`action` ∈ `uploaded, hash_verified, hash_mismatch, ocr_extracted, timeline_drafted, report_exported, manifest_exported, shared, share_revoked, viewed_via_share`.
Append-only table; the server writes these, never the client. `sha256` in the manifest is the **server** hash of the stored bytes.

## 2. Evidence Gap Detector
`POST /api/incidents/{id}/gaps` → `[{kind, detail}]`, `kind` ∈ `threat_no_message, date_unclear, witness_no_account, timeline_gap, money_no_record, no_evidence`.
The frontend owns the wording of each question. An LLM may pick the kinds, but must not return invented facts.

## 3. Case Journey Tracker
- `GET /api/incidents/{id}/journey` → `{incident_id, steps:[{stage, at, note}], reference_no, submitted_to, follow_up_on}` (empty journey if none)
- `PUT /api/incidents/{id}/journey` ← same shape
- `GET /api/journeys/due` → `{due: number}`: follow-ups on or before today where the last stage isn't `closed`/`unresolved`. Count only, no details.

## 4. Trusted Circle
- `GET /api/incidents/{id}/shares` → `[Share]`
- `POST /api/incidents/{id}/shares` ← `{evidence_ids, recipient_label, expires_in_hours}` (1–720) → `Share` with a random 64-char `token`
- `POST /api/shares/{id}/revoke`
- `GET /api/public/shares/{token}` (no auth) → `{recipient_label, expires_at, files:[{id, original_filename, mime, size, sha256, uploaded_at, url}]}` with **short-lived signed URLs**; appends to `access_log` and custody `viewed_via_share`. Return 404 with the same message for unknown, expired or revoked tokens.

## 5. Witness Contribution Portal
- `GET /api/incidents/{id}/witness-invites`, `POST` ← `{label, expires_in_hours}` (1–336)
- `GET /api/incidents/{id}/witness-statements` → `[{id, invite_id, incident_id, witness_name, statement, files:[{id, original_filename, mime, size, sha256}], submitted_at}]`
- `GET /api/witness-files/{file_id}/url` → `{signed_url}` (owner only)
- `GET /api/public/witness/{token}` (no auth) → `{label, expires_at}`
- `POST /api/public/witness/{token}` (no auth, multipart: `witness_name?`, `statement`, `files[]`): one time only, then mark `used_at`. Same type/size limits as evidence. Rate-limit by IP.
The witness never receives any owner data. Statements are stored apart from the owner's narrative and are read-only for the owner.

## 6. Patterns (own records only)
`POST /api/patterns` → `[{kind, incident_ids, detail}]`, `kind` ∈ `repeated_contact, threats_increasing, same_account, financial_requests`.
`same_account` must use only `involved_accounts` the user typed. Never look up or infer identities.

## 7. Community insights
`GET /api/community/insights` → `{threshold, by_category:[{label, count|null}], by_region:[{label, count|null}], updated_at}`
Count only incidents with `share_anonymized = true`. Use `null` for any bucket below `threshold` (5). Divisions only, no free text, no accounts, no dates finer than a month.

## 8. Scam Pattern Explainer
`POST /api/scam-explain` ← `{text}` → `[{signal, quote}]`, `signal` ∈ `advance_payment, unclear_employer, unrealistic_pay, sensitive_documents, pressure, off_platform`.
`quote` must be a verbatim substring of `text` (same grounding rule as the timeline). No "this is a scam" verdict.

## Report export
`POST /api/incidents/{id}/report` ← `{approved_fields: {country, narrative: true, summary: bool, event_ids: string[]}}` → `{export_id, download_url}`. Also log custody `report_exported` for the incident's files.
