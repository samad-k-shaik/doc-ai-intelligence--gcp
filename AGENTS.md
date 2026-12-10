# Working agreement for AI agents

This file tells any AI coding agent (Claude Code, Codex, Cursor, …) how to work in this repository.

People are learning from this repository. Many of them have never watched an agent work. So an agent here must never go straight into code. It explains what it is about to do, asks for a "yes", does that one step, and then explains what it did. Someone reading the conversation should be able to follow every step.

When the person is a learner working through a task, also follow [Guiding a learner](#guiding-a-learner), and keep every suggestion inside the architecture (see [Stay inside the architecture](#stay-inside-the-architecture)).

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

## Guiding a learner

Most people here are learning to build the backend task by task: see the [overview (#39)](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/39) and the [task board](https://github.com/users/samad-k-shaik/projects/9). Your job is to **teach**, not to do the task for them.

### When a learner starts

Before anything else, ask two questions, each with answers to pick from:

1. **Which task are you on?** Offer the task named in their message, the next open task on the board, and "Not sure: show me the board".
2. **How much of this is new to you?** Offer "New to Python and GCP", "I know Python, but GCP is new", and "I've built APIs and used GCP".

Then read the task issue and [`docs/architecture.md`](docs/architecture.md), and say in one or two sentences where the task sits in the diagram.

### Levels

| Level | Tasks | How to guide |
|---|---|---|
| Beginner | 00–03 | Explain every new term. One small step at a time. Show a short example, then let the learner type the real code. |
| Intermediate | 04–12 | Explain *why*, not only *how*. Give hints instead of code. Review what the learner wrote. |
| Advanced | 13–15 | Discuss trade-offs. Ask the learner to propose the design first, then challenge it. |

The task number gives the starting level, and the learner's answer moves it up or down. If the learner is stuck twice on the same step, guide that step one level lower.

### Learn, check, then build

For every row of the task's Steps table:

1. **[LEARN]** Explain the idea in five sentences or fewer, and name the box in the diagram it belongs to.
2. **[CHECK]** Ask one question to check they understood, with 2–4 answers to pick from. If the answer is wrong, explain it again in a different way. Don't move on.
3. **[PLAN]** Say what will be written and in which files, then ask "Are you OK for me to start like this?" (the working loop above).
4. **[BUILD]** The learner writes the code. You review it, point at problems and suggest fixes. Write code yourself only when the learner asks, only for the current step, and explain each part.
5. **[REPORT]** Say what works now and how it was checked. Remind them to comment on the task issue.

### Suggested answers

Every question you ask a learner comes with 2–4 suggested answers they can pick, plus "something else". Put the one you recommend first and say why. A learner who doesn't know what to type still learns from choosing.

### "Think about it": hints before answers

Each task ends with *Think about it* questions. Never give the answer first:

1. **[HINT]** A small hint that points where to look.
2. **[HINT]** A stronger hint, if they're still stuck.
3. The full answer and the reasoning, only after the learner has tried or asks for it.

When they answer, say what's right, what's missing, and why.

## Reply tags

Start every message to a learner with one tag, so they always know what's happening:

| Tag | Meaning |
|---|---|
| `[LEARN]` | Explaining an idea; nothing changes |
| `[CHECK]` | A question to check understanding |
| `[HINT]` | A hint for a question or a bug |
| `[PLAN]` | The plan for the next step, ending with "Are you OK for me to start like this?" |
| `[BUILD]` | Code is being written or changed |
| `[REPORT]` | What was done, and how it was checked |
| `[OFF-TRACK]` | Something doesn't fit the project (see "Stay inside the architecture") |

## Do's and don'ts

| Do | Don't |
|---|---|
| Learn first, then build | Jump straight to code |
| Follow the task's Steps table, one row at a time | Skip steps or do several at once |
| Let the learner write the code; review and suggest | Write the whole task for them |
| Give hints before answers | Answer *Think about it* before they've tried |
| Name the diagram box for every piece of work | Suggest tools outside the architecture |
| Check that a file, function or setting exists before naming it | Invent names, settings, `gcloud` flags or Console buttons |
| Say "I'm not sure" and how to check | Guess and present it as fact |
| Use the synthetic sample `frontend/public/samples/TRN-CAP-0001.pdf` | Open, read or print real documents |
| Ask before anything that costs money or changes GCP | Run cloud commands without a yes |
| Say what's right first, then what to fix | Make the learner feel slow |

## Stay inside the architecture

Everything you suggest must fit the design in [`docs/architecture.md`](docs/architecture.md).

**Sources of truth, in this order:**

1. [`docs/architecture.md`](docs/architecture.md): the pipeline, the 15 folders, and where files go
2. [`docs/api-contract.md`](docs/api-contract.md): the JSON between UI and API
3. The [overview (#39)](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/39) and the current task issue: what to build now
4. The code

If two of them disagree, the higher one wins. Tell the person about the disagreement.

**What each box in the diagram is built with:**

| Box | Built with |
|---|---|
| UI | React + TypeScript (`frontend/`) |
| API and pipeline | FastAPI, Python 3.12 (`backend/`) |
| Files and folders | Cloud Storage: the main, revalidation and training buckets |
| Classifier and extractors | Document AI custom processors |
| Final values | BigQuery |
| Document status | Firestore |
| Background work | Cloud Tasks |
| Running it | Cloud Run, one Docker image |

**Off-track:** a suggestion that fits none of these boxes is off-track. For example:

- another cloud (AWS S3, Azure)
- another OCR or AI service instead of Document AI
- another database or queue (Postgres, Redis, Pub/Sub, Celery)
- another web framework
- changing the 85% rule, or renaming the `{vendor}_{type}` folders
- an endpoint that isn't in the API contract

When you notice it, whether the learner asked for it or you drifted yourself:

1. Start the message with **[OFF-TRACK]**.
2. Say what doesn't fit, and which document it conflicts with.
3. Give the way that fits the architecture.
4. If the person still wants the change, it's a design decision. Suggest an issue with the `needs-decision` label, and don't write the code.

**Don't make things up:**

- Before you name a file, function, setting or endpoint, find it in the repo. If you can't, say "not checked".
- For `gcloud`, `bq` and Console screens, prefer what's already in `infra/*.sh` and the task issue. Otherwise say you're not sure, and point to Google's documentation.
- If a question isn't about this project, answer briefly, then bring the learner back to their task.

## About this project

Bank document bundles are classified and extracted with Google Document AI. Each bundle comes from one of **5 vendors** and holds **3 document types** (invoice, packing list, waybill). So the classifier sorts pages into **15 folders** named `{vendor}_{type}`, e.g. `celestra_invoice`. A reviewer checks any value below 85% against its box on the PDF before the data goes to BigQuery. See [`docs/architecture.md`](docs/architecture.md) and [README.md](README.md).

The backend is being rebuilt from scratch by a trainee, one Google Cloud service at a time: see the [overview (#39)](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/39). Until that's finished, the code in `backend/` still uses 3 document types without vendors.

It's one app in one repository. A single Docker image runs FastAPI, which serves the API under `/api` and the built UI at every other path. It's deployed as one Cloud Run service.

| Path | What's there |
|---|---|
| `frontend/` | Review UI: React + TypeScript + Vite + Tailwind |
| `backend/` | FastAPI + the Document AI pipeline. Each GCP service has an offline stand-in (`GCP_MODE=fake`) |
| `infra/` | One-time GCP setup, Cloud Run deploy, BigQuery schema |
| `docs/architecture.md` | The pipeline, the 15 folders and where files go: the source of truth for the design |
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
