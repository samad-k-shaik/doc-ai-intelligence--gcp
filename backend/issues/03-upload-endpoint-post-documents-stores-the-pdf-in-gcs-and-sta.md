# Upload endpoint: POST /documents stores the PDF in GCS and starts the pipeline

- **GitHub:** [#18](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/18)
- **Labels:** `enhancement`, `backend`
- **Milestone:** MVP: Backend pipeline

## Goal
Implement `POST /documents` from `docs/api-contract.md`. The diagram's "file upload → FastAPI" step.

## Tasks
- [ ] `multipart/form-data` with one field `file`
- [ ] Reject files over 20 MB with **413**, and non-PDF or broken PDFs with **415** (check the `%PDF` header and open it, don't trust the extension)
- [ ] Save to `gs://<bucket>/originals/{documentId}/{fileName}`
- [ ] Create the document record with `status: "uploaded"`
- [ ] Start the pipeline in the background and return **201** with a `DocumentSummary` right away

## Acceptance criteria
- The request returns in well under a second, whatever the PDF size
- Uploading several files at once gives each its own document id
