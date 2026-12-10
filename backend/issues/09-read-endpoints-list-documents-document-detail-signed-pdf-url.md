# Read endpoints: list documents, document detail, signed PDF URL

- **GitHub:** [#24](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/24)
- **Labels:** `enhancement`, `backend`
- **Milestone:** MVP: Backend pipeline

## Goal
The endpoints the Documents list and Review screens read from ([#5](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/5), [#6](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/6), [#7](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/7)).

## Tasks
- [ ] `GET /documents?status=` → `DocumentSummary[]`, newest first
- [ ] `GET /documents/{id}` → `DocumentDetail` with sub-documents, fields and tables; **404** if unknown
- [ ] `GET /documents/{id}/pdf-url` → V4 signed **GET** URL for the original PDF, valid about 15 minutes, plus `expiresAt`
- [ ] Signing works on Cloud Run without a key file (IAM `signBlob`)

## Acceptance criteria
- The UI's documents list, PDF viewer and fields panel work against the real backend
