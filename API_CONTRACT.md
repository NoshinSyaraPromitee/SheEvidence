GET    /api/incidents                     → [{id, category, narrative, occurred_at, date_precision, status, created_at}]
POST   /api/incidents                     ← {category, narrative, occurred_at?, date_precision, region_code?}
GET    /api/incidents/{id}                → incident
DELETE /api/incidents/{id}                → {deleted: true}
POST   /api/incidents/{id}/evidence       ← multipart file, headers: X-Client-SHA256
                                          → {id, object_key, original_filename, mime, size_bytes, sha256, sha256_match}
GET    /api/evidence/{id}/url             → {signed_url}
POST   /api/incidents/{id}/ocr            ← {evidence_id} → {artifact_id, text, model}
POST   /api/incidents/{id}/timeline       → {artifact_id, events:[{event, date, precision, source_evidence_id, quoted_span}], rejected:[...]}
GET    /api/incidents/{id}/timeline       → events
POST   /api/incidents/{id}/report         ← {approved_fields} → {export_id, download_url}
GET    /api/resources?country=BD          → [{organization, purpose, contact, url, source, verified_at}]

### Note on OCR Processing
Because OCR can take 10-60 seconds, the `POST /api/incidents/{id}/ocr` endpoint will immediately return a `status: "processing"` and run in the background. 
The frontend should poll `GET /api/artifacts/{artifact_id}` every few seconds until `status: "done"` to get the extracted text.
