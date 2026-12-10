# Run the pipeline in the background with Cloud Tasks and keep status in Firestore

- **GitHub:** [#26](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/26)
- **Labels:** `enhancement`, `backend`, `infra`
- **Milestone:** MVP: Backend pipeline

## Goal
Cloud Run limits request time, so the pipeline must not run inside the upload request. The UI checks the status every 1.5 s, so status must be stored somewhere every instance can read.

## Tasks
- [ ] Document records in Firestore (one per uploaded PDF); in-memory store for local dev and tests
- [ ] Upload, reclassify and reextract enqueue a Cloud Task that calls `POST /internal/tasks/process`
- [ ] Only Cloud Tasks may call that route: check the OIDC token, or put it on a separate private service
- [ ] Cloud Run timeout above the longest pipeline run; queue retry settings that don't run a document twice at the same time
- [ ] Any failed step sets `status: "failed"` with `error`

## Acceptance criteria
- Uploading a large PDF does not time out, and its status moves through each stage in the UI
