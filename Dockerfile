# One image for the whole app: the review UI and the FastAPI backend.
#
#   docker build -t doc-ai .
#   docker run --rm -p 8080:8080 doc-ai          # open http://localhost:8080 (offline fakes, no GCP)
#
# Cloud Run builds it with infra/deploy.sh.

# --- Stage 1: build the review UI (static files in /ui/dist) ---------------------------
FROM node:22-slim AS ui
WORKDIR /ui
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# The deployed UI talks to the API on the same address. Pass --build-arg VITE_USE_MOCK=true
# for a UI-only demo build that runs on mock data.
ARG VITE_USE_MOCK=false
ENV VITE_USE_MOCK=${VITE_USE_MOCK} \
    VITE_API_BASE_URL=/api
RUN npm run build

# --- Stage 2: the API, serving the UI from stage 1 -------------------------------------
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8080 \
    FRONTEND_DIST=/app/static

WORKDIR /app
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/app ./app
COPY --from=ui /ui/dist ./static

RUN useradd --create-home appuser
USER appuser

# Cloud Run sets $PORT
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]
