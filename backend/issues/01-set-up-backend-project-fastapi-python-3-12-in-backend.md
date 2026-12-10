# Set up backend project (FastAPI + Python 3.12) in backend/

- **GitHub:** [#16](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/16)
- **Labels:** `enhancement`, `backend`
- **Milestone:** MVP: Backend pipeline

## Goal
Create the `backend/` folder next to `frontend/`, with a FastAPI app that can run locally with no GCP account.

## Tasks
- [ ] Folder layout: `app/` (routes, models, pipeline, services), `tests/`, `infra/`
- [ ] Settings from environment variables (`pydantic-settings`), with `.env.example`
- [ ] Pydantic models for every object in `docs/api-contract.md`, sent as **camelCase** JSON
- [ ] A fake for each GCP dependency (Document AI, GCS, BigQuery), switched by `GCP_MODE=fake|gcp`
- [ ] `GET /health`
- [ ] CORS for the UI origin and `http://localhost:5173`
- [ ] `Dockerfile` for Cloud Run (listens on `$PORT`)
- [ ] pytest + ruff; a `backend/README.md` with run instructions

## Acceptance criteria
- `uvicorn app.main:app --reload` starts and `/docs` lists the contract endpoints
- `pytest` passes offline
- The UI works against it with `VITE_USE_MOCK=false` and `VITE_API_BASE_URL=http://localhost:8080`

Related: [#2](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/2) (API contract)
