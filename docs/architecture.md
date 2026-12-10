# How it works

A bank uploads a bundle of trade documents as one PDF. The app finds out which document is on each page, pulls out the values, and asks a person to check any value it isn't sure about before the data goes to BigQuery.

## The pipeline

```mermaid
flowchart LR
    UI[Review UI] -->|upload PDF| API[FastAPI on Cloud Run]
    API --> ORIG[(GCS originals/)]
    ORIG --> SPLIT[Split into pages]
    SPLIT --> CLS[Document AI classifier]
    CLS -->|confidence ≥ 85%| FOLD[(GCS classified/&lt;type&gt;/)]
    CLS -->|confidence < 85%| REVAL[(Revalidation bucket)]
    CLS --> EXT[Document AI extractor]
    EXT --> SCORE{All values ≥ 85%?}
    SCORE -->|yes| BQ[(BigQuery)]
    SCORE -->|no, first try| EXT
    SCORE -->|no, after retry| REVIEW[Needs review]
    REVIEW -->|correct / re-classify / re-extract / approve| BQ
    BQ --> UI
```

1. A user uploads a PDF in the UI. FastAPI (on Cloud Run) stores it in Cloud Storage.
2. The PDF is split into pages. Each page goes through the Document AI **classifier** (what kind of document is it?) and then the **extractor** (which values does it contain?).
3. Each value gets a confidence score. If everything is ≥ 85%, the results go to **BigQuery**. Otherwise the pipeline extracts once more. If values are still low after that, the document is marked **Needs review**.
4. In the review screen, a person compares each value with its box on the PDF. They can correct or confirm values, re-run the classifier or extractor, and approve.

## Where each part lives

| Part of the diagram | Code |
|---|---|
| Review UI | [`frontend/`](../frontend/) |
| FastAPI, split, classify, extract, score | [`backend/app/`](../backend/app/): the step order is in `pipeline/orchestrator.py`, the 85% rules in `pipeline/scoring.py` |
| Buckets, BigQuery table, Firestore, Cloud Tasks queue | Created once by [`infra/setup.sh`](../infra/setup.sh) |
| The JSON between UI and API | [`docs/api-contract.md`](api-contract.md) |

Every Google Cloud service has an offline stand-in in the backend (`GCP_MODE=fake`), so the whole pipeline runs on a laptop with no GCP account. See [`backend/README.md`](../backend/README.md).

## How it's deployed

```
Browser ──► Cloud Run service "doc-ai"  (one Docker image)
              ├─ /api/...                  FastAPI: the API in docs/api-contract.md
              ├─ /internal/tasks/process   called by Cloud Tasks to run the pipeline in the background
              └─ everything else           the built review UI
```

The root [`Dockerfile`](../Dockerfile) builds the UI and copies it into the API's image, and FastAPI serves it at every path outside `/api`. The UI and the API share one address, so there's no CORS to configure, and they're always deployed together from the same commit.

How to set up Google Cloud and deploy: [`infra/README.md`](../infra/README.md).
