#!/usr/bin/env bash
# Build from source and deploy to Cloud Run. Run from the project root folder.
# Usage: PROJECT_ID=my-project REGION=asia-south1 ./infra/deploy.sh
set -euo pipefail

: "${PROJECT_ID:?set PROJECT_ID}"
REGION="${REGION:-asia-south1}"
SERVICE="${SERVICE:-doc-ai-backend}"
SA="doc-ai-backend@${PROJECT_ID}.iam.gserviceaccount.com"

gcloud run deploy "$SERVICE" \
  --project="$PROJECT_ID" \
  --region="$REGION" \
  --source=. \
  --service-account="$SA" \
  --timeout=900 \
  --memory=1Gi \
  --no-allow-unauthenticated \
  --env-vars-file="infra/env.${ENVIRONMENT:-dev}.yaml"

# After the first deploy, set SERVICE_URL (the Cloud Tasks target) to the service URL:
#   URL=$(gcloud run services describe "$SERVICE" --region "$REGION" --format='value(status.url)')
#   gcloud run services update "$SERVICE" --region "$REGION" --update-env-vars SERVICE_URL=$URL
