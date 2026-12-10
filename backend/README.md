# Backend: FastAPI + Document AI pipeline

Implements [`docs/api-contract.md`](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/blob/main/docs/api-contract.md) for the review UI, and the pipeline from the architecture diagram:

```mermaid
flowchart LR
    UP[POST /documents] --> GCS[(GCS originals/)]
    GCS --> SPLIT[Split into pages]
    SPLIT --> CLS[Document AI classifier]
    CLS -->|confidence ≥ 85%| FOLD[(GCS classified/&lt;type&gt;/)]
    CLS -->|confidence < 85%| REVAL[(Revalidation bucket)]
    CLS --> EXT[Document AI extractor]
    EXT --> SCORE{All values ≥ 85%?}
    SCORE -->|yes| BQ[(BigQuery)]
    SCORE -->|no, first try| EXT
    SCORE -->|no, after retry| REVIEW[needs_review → UI]
    REVIEW -->|correct / reclassify / reextract / approve| BQ
```

## Layout

| Path | What's there |
|---|---|
| `app/main.py` | FastAPI app, CORS, routers |
| `app/config.py` | All settings (env vars / `.env`) |
| `app/models/schemas.py` | Pydantic models matching the contract (camelCase JSON) |
| `app/api/routes/documents.py` | `/documents` endpoints used by the UI |
| `app/api/routes/internal.py` | `/health` and the Cloud Tasks target `/internal/tasks/process` |
| `app/api/routes/fake_gcs.py` | Local only (`GCP_MODE=fake`): serves the uploaded PDFs so the UI's PDF viewer works without GCP |
| `app/pipeline/orchestrator.py` | split → classify → extract → score → BigQuery / needs_review |
| `app/pipeline/scoring.py` | The 85% confidence rules |
| `app/services/pdf_splitter.py` | Page count, split, merge (pypdf) |
| `app/services/docai.py` | Document AI classifier and extractor clients (+ a fake) |
| `app/services/docai_mapping.py` | Document AI JSON → contract fields, boxes, pages, tables |
| `app/services/storage.py` | GCS upload/download/signed URLs and the folder layout |
| `app/services/bigquery.py` | Rows for BigQuery (+ a fake) |
| `app/services/repository.py` | Document state: in-memory or Firestore |
| `app/services/tasks.py` | Background work: inline or Cloud Tasks |
| `infra/` | GCP setup script, Cloud Run deploy, BigQuery schema, bucket CORS |
| `tests/` | pytest, runs fully offline |
| [`issues/`](issues/) | The backend GitHub issues (#16–#28) as markdown files |

Every GCP dependency has a fake, so the whole pipeline runs locally with no GCP account (`GCP_MODE=fake`). In fake mode `GET /documents/{id}/pdf-url` returns `http://localhost:8080/fake-gcs/...`, which this backend serves itself.

## Run locally

Requires Python 3.12+.

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8080
```

Open http://localhost:8080/docs. To use it from the UI, set `VITE_USE_MOCK=false` and `VITE_API_BASE_URL=http://localhost:8080` in `frontend/.env.local`.

```bash
pytest          # tests
ruff check .    # lint
```

## Run against real GCP

1. `PROJECT_ID=<project> ./infra/setup.sh`: APIs, buckets, BigQuery table, Firestore, Cloud Tasks queue, service account.
2. Create the Document AI processors (one classifier, and an extractor per document type) and put their ids in `.env` or `infra/env.dev.yaml`.
3. Locally: `gcloud auth application-default login`, then set `GCP_MODE=gcp` in `.env`.
4. Deploy: `PROJECT_ID=<project> ./infra/deploy.sh`, then set `SERVICE_URL` as the script says.

## Settings that matter

| Variable | Default | Meaning |
|---|---|---|
| `GCP_MODE` | `fake` | `gcp` calls Document AI, GCS and BigQuery |
| `CORS_ORIGINS` | `["http://localhost:5173"]` | JSON list; add the deployed UI's origin |
| `PUBLIC_BASE_URL` | `http://localhost:8080` | Fake mode only: base of the local PDF URLs |
| `REPOSITORY_BACKEND` | `memory` | `firestore` on Cloud Run (memory is lost on restart) |
| `TASK_MODE` | `inline` | `cloud_tasks` on Cloud Run, so the pipeline isn't tied to the upload request |
| `CONFIDENCE_THRESHOLD` | `0.85` | Below this a value counts as low |
| `MAX_EXTRACTION_ATTEMPTS` | `2` | First run + one automatic retry |
| `DOCAI_EXTRACTOR_IDS` | `{}` | JSON map of classifier type → extractor processor id |

## Open points

See [#10](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/10): page splitting vs the Document AI splitter, the list of document types, what "5×3 = 15" folders means, and whether the 85% threshold is per field or per document. Authentication (IAP) is [#11](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/11). All backend work: [`issues/`](issues/) and milestone **MVP: Backend pipeline**.
