# End-to-end test with the sample bundle and the review UI

- **GitHub:** [#28](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/28)
- **Labels:** `backend`, `frontend`
- **Milestone:** MVP: Backend pipeline

## Goal
Prove the whole flow on GCP with the synthetic sample `TRN-CAP-0001.pdf` (never real customer documents).

## Tasks
- [ ] Upload → split → classify → extract → score, checked stage by stage in the UI
- [ ] Boxes from the real extractor line up with the values in the PDF viewer
- [ ] Low values → retry → `needs_review` → correct → approve → rows in BigQuery
- [ ] Re-classify and re-extract from the UI
- [ ] Compare the backend's JSON with the UI mock fixture and update `docs/api-contract.md` if anything differs

## Acceptance criteria
- The UI runs with `VITE_USE_MOCK=false` against the deployed backend with no code changes
