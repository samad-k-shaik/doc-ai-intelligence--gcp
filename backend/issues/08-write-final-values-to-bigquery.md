# Write final values to BigQuery

- **GitHub:** [#23](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/23)
- **Labels:** `enhancement`, `backend`
- **Milestone:** MVP: Backend pipeline

## Goal
Load the final values into BigQuery when a document completes automatically or a reviewer approves it.

## Tasks
- [ ] One row per value: document id, file name, sub-document, document type, field key, value, normalized value, confidence, **page and box**, corrected, original value, approved by, load time
- [ ] Table schema in `backend/infra/bigquery_schema.json`
- [ ] Idempotent: approving or re-running must not duplicate rows (MERGE on `document_id` or delete-then-insert)
- [ ] A failed insert surfaces as an error, not silent data loss

## Acceptance criteria
- After approval, a query on `document_id` returns every value, including corrections
