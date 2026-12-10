# Docs

How the system works, and the agreements between its parts.

| Document | Read it when |
|---|---|
| [`architecture.md`](architecture.md) | You want the big picture: the pipeline, where each part lives, how it's deployed |
| [`api-contract.md`](api-contract.md) | You change an endpoint or a JSON shape. It's the source of truth for the API |
| [`issues/backend/`](issues/backend/) | You want the original backend tasks (#16–#28). GitHub is the source of truth for their status |

If you change the API, change `api-contract.md`, `frontend/src/api/types.ts` and `backend/app/models/schemas.py` in the same pull request.

## Docs that live next to their code

How to use a folder is explained in that folder's README:

| README | What it covers |
|---|---|
| [`frontend/README.md`](../frontend/README.md) | How the UI code is organised, mock data, the Demo tab |
| [`backend/README.md`](../backend/README.md) | How the backend code is organised, running it on its own, settings |
| [`infra/README.md`](../infra/README.md) | Google Cloud setup and deploy |
| [`scripts/README.md`](../scripts/README.md) | Rebuilding the demo PDF and its mock data |
