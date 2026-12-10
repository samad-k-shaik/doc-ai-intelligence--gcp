# Doc AI Intelligence (GCP)

Document processing for bank document bundles (tax invoice, packing list, air waybill, …) using Google Document AI. It includes a review UI that shows each extracted value as a box on the original PDF.

> **This repository is public.** Never commit real customer or bank documents. The only PDF in the repo is a synthetic sample with fictional companies.

## Architecture

A user uploads a PDF. The backend splits it into pages, asks Document AI what each page is (the **classifier**) and which values it contains (the **extractor**), and scores each value. If every value is at least 85% confident, the results go to **BigQuery**. Otherwise a person checks them in the review screen first.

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

1. **Upload:** the UI sends the PDF to FastAPI, which stores it in Cloud Storage.
2. **Split:** the PDF becomes one file per page.
3. **Classify:** Document AI decides the vendor and the document type of each page. Sure pages are copied to one of **15 folders**; unsure pages go to the revalidation bucket.
4. **Extract:** an extractor for the document type reads the **MD** (header fields such as invoice number, date and totals) and the **LOI** (the line-items table), each value with a confidence and a box on the page.
5. **Check:** the vendor name printed on the page must match the folder, and every value must be at least 85% confident. If values are low, the extractor tries once more.
6. **Finish:** good documents go to BigQuery. Anything still unsure waits in the revalidation bucket until a person fixes it in the review screen and approves it.

Around the pipeline: everything runs on **Cloud Run**, **Cloud Tasks** runs the pipeline in the background so the upload doesn't wait, and **Firestore** keeps each document's status.

### The 15 folders

Each of **5 vendors** sends **3 document types**: invoice, packing list and waybill. That gives 15 classifier labels, and each label is also a folder name: `{vendor}_{type}`, e.g. `celestra_invoice`, `celestra_packinglist`, `celestra_waybill`. The full list of vendors is in [#39](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/39).

```
gs://<project>-doc-ai/                                   main bucket
  originals/{documentId}/{fileName}                      the uploaded PDF
  splits/{documentId}/page-0001.pdf                      one file per page
  classified/{vendor}_{type}/{documentId}/page-0001.pdf  the 15 folders
  results/{documentId}/extraction.json                   values, boxes and page numbers

gs://<project>-doc-ai-revalidation/                      waiting for a person
  classifier/{documentId}/page-0001.pdf                  the classifier wasn't sure, or the vendor name didn't match
  extractor/{vendor}_{type}/{documentId}/page-0001.pdf   values still below 85% after the retry
```

> This is the design the backend is being built to, step by step (see [Project tracking](#project-tracking)). The code in `backend/` today still uses 3 document types without vendors.

More detail, where each part lives in the code, and how it's deployed: [`docs/architecture.md`](docs/architecture.md).

## What's where

```
doc-ai-intelligence--gcp/
├── frontend/     Review UI: React + TypeScript + Vite + Tailwind
├── backend/      API + Document AI pipeline: FastAPI, code and tests
├── infra/        Google Cloud setup, Cloud Run deploy, BigQuery schema
├── scripts/      Developer tools: rebuild the demo PDF and its data
├── docs/         How it works, the API contract, issue notes
├── Dockerfile    One image for the whole app: UI + API
├── Makefile      Every command: make dev, make test, make deploy, …
└── AGENTS.md     How AI agents (Claude, Codex, …) must work here and guide learners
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

Work is planned in [GitHub Issues](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues):

| Part | Where |
|---|---|
| Review UI | Milestone **MVP: Review UI with mock data** |
| Backend, built from scratch one Google Cloud service at a time | Overview [#39](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/39) and the [task board](https://github.com/users/samad-k-shaik/projects/9) (Tasks 00–15) |
| Open design questions | [#10](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/10) |
