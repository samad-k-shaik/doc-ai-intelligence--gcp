# GCP setup: buckets, BigQuery table, Firestore, Cloud Tasks queue, service account

- **GitHub:** [#17](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/17)
- **Labels:** `infra`, `backend`
- **Milestone:** MVP: Backend pipeline

## Goal
Create the GCP resources the pipeline needs, with a script so it can be repeated for dev and prod.

## Tasks
- [ ] Enable APIs: Cloud Run, Document AI, Storage, BigQuery, Firestore, Cloud Tasks, IAM Credentials
- [ ] Main bucket (originals, page splits, classified folders, results) and a **revalidation** bucket
- [ ] Bucket CORS for the UI, so PDF.js can load signed URLs (see `docs/api-contract.md`)
- [ ] BigQuery dataset and table, schema in `backend/infra/bigquery_schema.json`
- [ ] Firestore (native mode) for document status
- [ ] Cloud Tasks queue `doc-pipeline`
- [ ] Runtime service account with least-privilege roles, including `iam.serviceAccountTokenCreator` on itself (needed to sign GCS URLs on Cloud Run without a key file)
- [ ] Create the Document AI processors: one classifier, one extractor per document type
- [ ] Bucket lifecycle/retention rules for bank documents

## Acceptance criteria
- `backend/infra/setup.sh` sets up an empty project from scratch
- No service account key files are created or committed
