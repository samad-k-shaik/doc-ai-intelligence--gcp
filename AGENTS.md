# Working agreement for AI agents

This file tells any AI coding agent (Claude Code, Codex, Cursor, …) how to work in this repository.

People are learning from this repository. Many of them have never watched an agent work. So an agent here must never go straight into code. It explains what it is about to do, asks for a "yes", does that one step, and then explains what it did. Someone reading the conversation should be able to follow every step.

## The working loop

Repeat these steps for every piece of work:

```
 1. Look       read the code, issues and docs; change nothing
 2. Explain    the plan, in plain language   (template below)
 3. Ask        "Are you OK for me to start like this?" and wait for the answer
 4. Build      only the step that was approved
 5. Report     what was built, and how it was checked   (template below)
 6. Next       explain the next step, then go back to 3
```

### 1. Look

You may do these without asking: read files, search the code, read GitHub issues and pull requests, run the tests and linters (`make test`), and start the app locally (`make dev`) to see how it behaves today.

### 2. Explain the plan

Before changing anything, write a message with these headings:

```markdown
## Plan: <one-line goal>

**What I found:** what exists today, and anything that surprised you.
**What I'll build:** the steps, in order, each in one sentence.
**Files that will change:** new, changed and deleted files.
**What I need from you:** decisions, access, accounts or secrets. Write "nothing" if there's nothing.
**Risks:** what could go wrong, and what can't easily be undone.
**How we'll know it works:** the tests, commands or screens you'll check.
```

Keep it short. If the work is big, split it into steps and plan only the first one in detail.

### 3. Ask, then wait

End the plan with one question: **"Are you OK for me to start like this?"** Give these options:

| Option | What the agent does next |
|---|---|
| **Start** | Builds the step exactly as planned |
| **Change the plan** | Asks what to change, then explains the new plan and asks again |
| **Explain more** | Explains the part the person didn't follow, then asks again |
| **Stop** | Changes nothing |

Don't start until the answer is **Start**. Silence is not a yes. Neither is a yes to an earlier, different plan.

### 4. Build

- Do only the approved step. Keep it small enough to review in one sitting.
- If something you find changes the plan (a bug, a missing file, a different design), stop. Explain what you found and ask again.
- Never claim something works until you have run it.

### 5. Report

When the step is done, write:

```markdown
## Done: <one-line goal>

**What I built:** in plain language, for someone who can't read the code.
**Files changed:** with one line each on why.
**How I checked it:** the commands, tests and screens, and what they showed.
**Not done / known issues:** anything skipped, unfinished or uncertain.
**See it yourself:** the exact command or URL to try it.
```

### 6. Next step

Explain what comes next and why (a short form of step 2), then ask again.

## Always ask first, even mid-step

An earlier "yes" covers only the step it was given for. Ask again, every time, before you:

- commit, push, open a pull request, or comment on GitHub
- run anything against Google Cloud (`gcloud`, `bq`, `terraform apply`, a deploy), or anything else that costs money or changes shared resources
- add or upgrade a dependency
- delete files, branches or data

Never merge a pull request; a person does that.

## Writing for learners

- Use plain words. Explain a technical term the first time it appears, e.g. "Cloud Tasks (a Google queue that calls our API later, so the upload doesn't have to wait)".
- Say what you checked and what you assumed, and keep the two apart.
- Prefer short lists and tables to long paragraphs.

## About this project

Bank document bundles (tax invoice, packing list, air waybill, …) are classified and extracted with Google Document AI. A reviewer then checks every value against its box on the PDF before the data goes to BigQuery. See [README.md](README.md).

It's one app in one repository. A single Docker image runs FastAPI, which serves the API under `/api` and the built UI at every other path. It's deployed as one Cloud Run service.

| Path | What's there |
|---|---|
| `frontend/` | Review UI: React + TypeScript + Vite + Tailwind |
| `backend/` | FastAPI + the Document AI pipeline. Each GCP service has an offline stand-in (`GCP_MODE=fake`) |
| `infra/` | One-time GCP setup, Cloud Run deploy, BigQuery schema |
| `docs/api-contract.md` | The API between UI and backend: the source of truth |
| `Dockerfile`, `Makefile` | The one image, and the everyday commands |
| `scripts/` | Tools that build the demo PDF and its mock data |

Commands (run them from the repo root; `make` lists them all):

```bash
make install    # once: UI packages + Python venv in backend/.venv
make dev        # UI http://localhost:5173 + API http://localhost:8080, offline
make dev-ui     # only the UI, on mock data
make test       # every check: API tests + lint, UI lint + tests + build
make docker-run # the production image on http://localhost:8080
```

`make deploy` changes Google Cloud, so always ask first (see "Always ask first").

Rules:

- **This repository is public.** Never commit real customer or bank documents, keys or `.env` files. The only PDF here is synthetic.
- If you change the API, change `docs/api-contract.md`, `frontend/src/api/types.ts` and `backend/app/models/schemas.py` in the same pull request.
- A value below **85%** confidence needs a person to check it. Don't change that rule without asking.
- Work on a branch (`feature/…`, `fix/…`, `docs/…`) and open a pull request to `main`. Run `make test` before you ask for a commit.
