# Doc AI Intelligence (GCP)

Document processing for bank document bundles (tax invoice, packing list, air waybill, …) using Google Document AI. It includes a review UI that shows each extracted value as a box on the original PDF.

> **This repository is public.** Never commit real customer or bank documents. The only PDF in the repo is a synthetic sample with fictional companies.

## How it works

A user uploads a PDF. The backend splits it into pages, asks Document AI what each page is (the **classifier**) and which values it contains (the **extractor**), and scores each value. If every value is ≥ 85% confident, the results go to **BigQuery**. Otherwise a person checks them in the review screen first.

The diagram, and where each part lives in the code: [`docs/architecture.md`](docs/architecture.md).

## What's where

```
doc-ai-intelligence--gcp/
├── frontend/     Review UI: React + TypeScript + Vite + Tailwind
├── backend/      API + Document AI pipeline: FastAPI, code and tests
├── infra/        Google Cloud setup, Cloud Run deploy, BigQuery schema
├── scripts/      Developer tools: rebuild the demo PDF and its data
├── docs/         How it works, the API contract, issue notes
├── Dockerfile    One image for the whole app: UI + API
└── Makefile      Every command: make dev, make test, make deploy, …
```

Each folder has a README that explains what's in it and how to use it:

| Folder | Start here |
|---|---|
| `frontend/` | [`frontend/README.md`](frontend/README.md): how the UI code is organised, mock data, the Demo tab |
| `backend/` | [`backend/README.md`](backend/README.md): how the backend code is organised, settings |
| `infra/` | [`infra/README.md`](infra/README.md): set up Google Cloud and deploy |
| `scripts/` | [`scripts/README.md`](scripts/README.md): rebuild the demo data |
| `docs/` | [`docs/README.md`](docs/README.md): index of all project documents |

## Quick start

Requires Node.js 22+ and Python 3.12+.

```bash
make install       # once: npm packages, and a Python venv in backend/.venv
make dev           # UI on http://localhost:5173, API on http://localhost:8080
```

`make dev` runs the real API with its offline stand-ins for Google Cloud (`GCP_MODE=fake`), so you don't need a GCP account. Run `make` on its own to list every command:

| Command | What it does |
|---|---|
| `make dev-ui` | Only the UI, on mock data (no Python needed) |
| `make test` | Every check: API tests and lint, UI lint, tests and production build |
| `make docker-run` | Builds the production image and runs it on http://localhost:8080 |
| `make deploy PROJECT_ID=…` | Deploys to Cloud Run. One-time GCP setup first: [`infra/README.md`](infra/README.md) |

To see it work without uploading anything, open the **Demo** tab and click **Run demo**. More in [`frontend/README.md`](frontend/README.md#try-it).

## Project tracking

Work is planned in [GitHub Issues](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues), under the milestone **MVP: Review UI with mock data**. Open design questions for the backend are in [#10](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/10).
