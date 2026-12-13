#!/usr/bin/env bash
# One-time GCP setup for the backend. Review every line before running.
# Run from the repository root: PROJECT_ID=my-project REGION=asia-south1 ./infra/setup.sh
set -euo pipefail

: "${PROJECT_ID:?set PROJECT_ID}"
REGION="${REGION:-asia-south1}"
BUCKET="${BUCKET:-${PROJECT_ID}-doc-ai}"
REVAL_BUCKET="${REVAL_BUCKET:-${PROJECT_ID}-doc-ai-revalidation}"
SA_NAME="doc-ai-backend"
SA="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"

gcloud config set project "$PROJECT_ID"

gcloud services enable run.googleapis.com documentai.googleapis.com storage.googleapis.com \
  bigquery.googleapis.com firestore.googleapis.com cloudtasks.googleapis.com \
  artifactregistry.googleapis.com cloudbuild.googleapis.com iamcredentials.googleapis.com

# Buckets
gcloud storage buckets create "gs://${BUCKET}" --location="$REGION" --uniform-bucket-level-access
gcloud storage buckets create "gs://${REVAL_BUCKET}" --location="$REGION" --uniform-bucket-level-access
gcloud storage buckets update "gs://${BUCKET}" --cors-file=infra/cors.json

# BigQuery
bq --location="$REGION" mk --dataset "${PROJECT_ID}:doc_ai" || true
bq mk --table "${PROJECT_ID}:doc_ai.extracted_fields" infra/bigquery_schema.json || true
# Each document's newest values (every write appends rows; see the SQL file)
bq mk --use_legacy_sql=false --view "$(sed "s/{PROJECT_ID}/${PROJECT_ID}/" infra/bigquery_latest_view.sql)" \
  "${PROJECT_ID}:doc_ai.extracted_fields_latest" || true

# Firestore (native mode)
gcloud firestore databases create --location="$REGION" || true

# Cloud Tasks queue
gcloud tasks queues create doc-pipeline --location="$REGION" || true

# Runtime service account
gcloud iam service-accounts create "$SA_NAME" --display-name="Doc AI backend" || true
for role in roles/documentai.apiUser roles/bigquery.dataEditor \
            roles/bigquery.jobUser roles/datastore.user roles/cloudtasks.enqueuer roles/run.invoker; do
  gcloud projects add-iam-policy-binding "$PROJECT_ID" --member="serviceAccount:${SA}" --role="$role" >/dev/null
done
# Storage access on our own buckets only, not on every bucket in the project
for b in "$BUCKET" "$REVAL_BUCKET"; do
  gcloud storage buckets add-iam-policy-binding "gs://${b}" \
    --member="serviceAccount:${SA}" --role=roles/storage.objectAdmin >/dev/null
done
# Let the person running this script sign in as the service account locally:
#   gcloud auth application-default login --impersonate-service-account="$SA"
gcloud iam service-accounts add-iam-policy-binding "$SA" \
  --member="user:$(gcloud config get-value account)" --role=roles/iam.serviceAccountTokenCreator
# Needed to sign GCS URLs without a key file, and to mint Cloud Tasks OIDC tokens as itself
gcloud iam service-accounts add-iam-policy-binding "$SA" \
  --member="serviceAccount:${SA}" --role=roles/iam.serviceAccountTokenCreator
gcloud iam service-accounts add-iam-policy-binding "$SA" \
  --member="serviceAccount:${SA}" --role=roles/iam.serviceAccountUser

echo "Done. Create the Document AI classifier and extractor processors in the console, then deploy with ./infra/deploy.sh"
