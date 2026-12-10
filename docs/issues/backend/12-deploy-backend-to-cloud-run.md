# Deploy backend to Cloud Run

- **GitHub:** [#27](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/27)
- **Labels:** `infra`, `backend`
- **Milestone:** MVP: Backend pipeline

## Goal
Diagram: "deploy in Cloud Run". Same approach as the frontend deploy ([#12](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/12)).

## Tasks
- [ ] Build the container from `backend/Dockerfile` (Artifact Registry)
- [ ] Deploy with the runtime service account, env vars per environment (`backend/infra/env.<env>.yaml`), no unauthenticated access
- [ ] Processor ids and other config in env vars or Secret Manager, never in the repo
- [ ] GitHub Actions: lint + tests on every PR, deploy on merge to `main` (Workload Identity Federation, no JSON keys)
- [ ] Set the UI's `VITE_API_BASE_URL` to the service URL

## Acceptance criteria
- A merge to `main` deploys the backend, and `/health` returns `ok`

Related: [#11](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/11) (authentication via IAP)
