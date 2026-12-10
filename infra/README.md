# Infra: Google Cloud setup and deploy

Everything here changes a real Google Cloud project, and some of it costs money. Read each script before you run it. You don't need any of this to run the app locally: `make dev` uses offline stand-ins.

Run every command from the **repository root**.

| File | What it does |
|---|---|
| [`setup.sh`](setup.sh) | One-time project setup: APIs, buckets, BigQuery table, Firestore, Cloud Tasks queue, service account |
| [`deploy.sh`](deploy.sh) | Builds the one image (UI + API) with Cloud Build and deploys it to Cloud Run. `make deploy` runs it |
| [`env.dev.yaml`](env.dev.yaml) | The Cloud Run settings for the dev environment. Fill in the `<…>` values before you deploy |
| [`bigquery_schema.json`](bigquery_schema.json) | Columns of the `doc_ai.extracted_fields` table: one row per extracted value |
| [`bigquery_latest_view.sql`](bigquery_latest_view.sql) | The `doc_ai.extracted_fields_latest` view: each document's newest values. The table keeps every write (approving a correction adds a new set of rows), so read this view instead |
| [`cors.json`](cors.json) | Lets the browser read PDFs from the bucket. Why: [API contract, GCS bucket CORS](../docs/api-contract.md#gcs-bucket-cors) |

## Set up a project and deploy

1. `PROJECT_ID=<project> ./infra/setup.sh`: APIs, buckets, BigQuery table, Firestore, Cloud Tasks queue, service account.
2. Create the Document AI processors (one classifier, and an extractor per document type) and put their ids in `backend/.env` or `infra/env.dev.yaml`.
3. Locally: `gcloud auth application-default login`, then set `GCP_MODE=gcp` in `backend/.env`.
4. Deploy: `make deploy PROJECT_ID=<project>` builds the one image (UI + API) and deploys it. Then set `SERVICE_URL` as `infra/deploy.sh` says.

## What `setup.sh` creates

| Resource | Name |
|---|---|
| Buckets | `<project>-doc-ai` (originals and classified pages), `<project>-doc-ai-revalidation` |
| BigQuery | dataset `doc_ai`, table `extracted_fields`, view `extracted_fields_latest` |
| Firestore | the default database, native mode |
| Cloud Tasks queue | `doc-pipeline` |
| Service account | `doc-ai-backend`, with the roles listed in the script |

The region defaults to `asia-south1`. Set `REGION=…` to change it.

## After deploying

The service is deployed with `--no-allow-unauthenticated`, so only signed-in callers get in. People will reach the UI through Identity-Aware Proxy ([#11](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/11)). Until then, open it with `gcloud run services proxy`.

Every setting the backend reads is listed in [`backend/README.md`](../backend/README.md#settings-that-matter).
