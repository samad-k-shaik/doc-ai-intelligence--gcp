# Pipeline step 1: count pages and split the PDF into one file per page

- **GitHub:** [#19](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/19)
- **Labels:** `enhancement`, `backend`
- **Milestone:** MVP: Backend pipeline

## Goal
Diagram: "How many pages are PDFs, divide each page" → PDF_1, PDF_2, PDF_3.

## Tasks
- [ ] Status `splitting`
- [ ] Count pages and set `pageCount`
- [ ] Write each page to `gs://<bucket>/splits/{documentId}/page-0001.pdf`, …
- [ ] Remember which original page each split file came from: every page number in the API is **1-based and relative to the original PDF**
- [ ] A broken PDF sets `status: "failed"` with a readable `error`

## Open question
Splitting every page cuts a 2-page invoice in half. Should the Document AI splitter be used instead? See [#10](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/10), question 6.

## Acceptance criteria
- A 3-page PDF gives 3 split files and `pageCount: 3`
