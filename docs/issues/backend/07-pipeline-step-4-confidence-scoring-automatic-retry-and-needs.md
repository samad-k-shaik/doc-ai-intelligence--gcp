# Pipeline step 4: confidence scoring, automatic retry and needs_review

- **GitHub:** [#22](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/22)
- **Labels:** `enhancement`, `backend`
- **Milestone:** MVP: Backend pipeline

## Goal
Diagram: confidence ≈ 85% check. ≥ 85% goes to BigQuery, below goes back to the extractor (red loop).

## Tasks
- [ ] Status `scoring`
- [ ] `confidence` per sub-document, `overallConfidence` (mean of all values) and `lowConfidenceCount` (values < 0.85 that are **not** corrected or confirmed)
- [ ] All values ≥ 0.85 and classification sure → write to BigQuery, `status: "completed"`
- [ ] Some values < 0.85 on the first attempt → extract again automatically (one retry)
- [ ] Still low after the retry → `status: "needs_review"`
- [ ] Threshold and number of attempts set in config

## Open question
Is 85% per field, per document, or both? See [#10](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/10), question 4.

## Acceptance criteria
- Tests for: all high → completed; low → retry → needs_review with `attempts: 2`
