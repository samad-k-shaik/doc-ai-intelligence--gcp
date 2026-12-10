# How it works

A bank uploads a bundle of trade documents as one PDF. The app finds out which document is on each page, pulls out the values, and asks a person to check any value it isn't sure about before the data goes to BigQuery.

## The pipeline

```mermaid
flowchart TD
    UI["Review UI"] -->|"upload PDF"| API["FastAPI on Cloud Run"]
    API --> ORIG[("Cloud Storage<br/>originals/")]
    ORIG --> SPLIT["Split into pages<br/>PDF_1, PDF_2, PDF_3 …"]
    SPLIT --> CLS["Document AI classifier<br/>15 labels: vendor_type"]
    CLS -->|"85% or more sure"| FOLD[("Cloud Storage<br/>classified/vendor_type/<br/>15 folders")]
    CLS -->|"less sure"| RVC[("Revalidation bucket<br/>classifier/")]
    CLS --> EXT["Document AI extractor<br/>one per type"]
    EXT --> VALUES["MD: header fields<br/>LOI: line items"]
    VALUES --> VEND{"Printed vendor name<br/>matches the folder?"}
    VEND -->|"no"| RVC
    VEND -->|"yes"| SCORE{"Every value<br/>85% or more?"}
    SCORE -->|"yes"| BQ[("BigQuery")]
    SCORE -->|"no, first try:<br/>extract once more"| EXT
    SCORE -->|"no, after the retry"| RVE[("Revalidation bucket<br/>extractor/")]
    RVC --> PERSON["A person fixes it<br/>in the review screen"]
    RVE --> PERSON
    PERSON -->|"approve"| BQ
    BQ -->|"results"| UI
```

1. **Upload.** A user uploads a PDF in the UI. FastAPI (on Cloud Run) stores it in Cloud Storage under `originals/`.
2. **Split.** The PDF is split into one file per page (`splits/`).
3. **Classify.** The Document AI **classifier** gives each page one of **15 labels**, `{vendor}_{type}`: 5 vendors × 3 types (invoice, packing list, waybill). A page it's at least 85% sure about is copied to `classified/{vendor}_{type}/`. A page it's less sure about goes to `classifier/` in the revalidation bucket. Consecutive pages with the same label form one document (a 2-page invoice stays together).
4. **Extract.** Each document goes to the **extractor** for its type. It returns the **MD** (header fields) and the **LOI** (line items), each value with a confidence and a box on the page.
5. **Check the vendor.** The vendor name printed on the page (seller, exporter or shipper) must match the vendor in the folder name. If it doesn't, a person checks the page.
6. **Score.** If every value is at least 85% confident, the results go to **BigQuery**. Otherwise the pipeline extracts once more. If values are still low after that, the pages go to `extractor/` in the revalidation bucket and the document is marked **Needs review**.
7. **Review.** In the review screen, a person compares each value with its box on the PDF. They can correct or confirm values, set a page's label, re-run the classifier or extractor, and approve. Approving writes the values to BigQuery.

> This is the design the backend is being built to, one task at a time ([#39](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/39)). The code in `backend/` today still uses 3 document types without vendors and has no vendor-name check yet.

## Where files go

```
gs://<project>-doc-ai/                                   main bucket
  originals/{documentId}/{fileName}                      the uploaded PDF
  splits/{documentId}/page-0001.pdf                      one file per page
  classified/{vendor}_{type}/{documentId}/page-0001.pdf  the 15 folders
  results/{documentId}/extraction.json                   values, boxes and page numbers

gs://<project>-doc-ai-revalidation/                      waiting for a person
  classifier/{documentId}/page-0001.pdf                  the classifier wasn't sure, or the vendor name didn't match
  extractor/{vendor}_{type}/{documentId}/page-0001.pdf   values still below 85% after the retry

gs://<project>-doc-ai-training/                          real sample documents for training: private, never in this repo
```

## Where each part lives

| Part of the diagram | Code |
|---|---|
| Review UI | [`frontend/`](../frontend/) |
| FastAPI, split, classify, extract, score | [`backend/app/`](../backend/app/): the step order is in `pipeline/orchestrator.py`, the 85% rules in `pipeline/scoring.py` |
| Buckets, BigQuery table, Firestore, Cloud Tasks queue | Created once by [`infra/setup.sh`](../infra/setup.sh) |
| Document AI classifier and extractors | Trained by hand in the Document AI Workbench (Tasks 04 and 06 in [#39](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/39)) |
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
