#!/usr/bin/env bash
# Build the one image (UI + API, root Dockerfile) with Cloud Build and deploy it to Cloud Run.
# Run from the repository root:   PROJECT_ID=my-project ./infra/deploy.sh   (or: make deploy PROJECT_ID=...)
set -euo pipefail

: "${PROJECT_ID:?set PROJECT_ID}"
REGION="${REGION:-asia-south1}"
SERVICE="${SERVICE:-doc-ai}"
SA="doc-ai-backend@${PROJECT_ID}.iam.gserviceaccount.com"

# --no-allow-unauthenticated: only signed-in callers get in. People will reach the UI through
# Identity-Aware Proxy (#11); until then, open it with `gcloud run services proxy`.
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
