# Revalidation endpoints: correct a field, re-classify, re-extract, approve

- **GitHub:** [#25](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/25)
- **Labels:** `enhancement`, `backend`
- **Milestone:** MVP: Backend pipeline

## Goal
The backend side of the review actions in [#8](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/8). This is the diagram's "revalidation" path.

## Tasks
- [ ] `PATCH /documents/{id}/fields/{fieldId}`: set `value`, `corrected: true`, keep the first old text in `originalValue`; sending the current value means "confirmed"; recalculate `lowConfidenceCount`; return `DocumentDetail`
- [ ] `POST /documents/{id}/reclassify`: start a background classify + extract, return status `classifying`
- [ ] `POST /documents/{id}/reextract`: start a background extract, return status `extracting`
- [ ] New results replace current values, including corrections
- [ ] `POST /documents/{id}/approve`: write to BigQuery, set `status: "completed"` and `approvedAt`; the document is read-only afterwards
- [ ] **409** for all of these while processing or after approval
- [ ] Record who made each correction or approval and when (depends on [#11](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/11))

## Acceptance criteria
- A `needs_review` document can be corrected and approved, and the corrected values are in BigQuery
