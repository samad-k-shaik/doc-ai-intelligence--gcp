# Doc AI Intelligence (GCP)

Document processing for bank document bundles (tax invoice, packing list, air waybill, …) using Google Document AI. It includes a review UI that shows each extracted value as a box on the original PDF.

> **This repository is public.** Never commit real customer or bank documents. The only PDF in the repo is a synthetic sample with fictional companies.

## How it works

```mermaid
flowchart LR
    UI[Review UI] -->|upload PDF| API[FastAPI on Cloud Run]
    API --> SPLIT[Split into pages]
    SPLIT --> CLS[Document AI classifier]
    CLS --> EXT[Document AI extractor]
    EXT --> SCORE{Confidence ≥ 85%?}
    SCORE -->|yes| BQ[(BigQuery)]
    SCORE -->|no, first try| EXT
    SCORE -->|no, after retry| REVIEW[Needs review]
    REVIEW -->|re-classify / re-extract / correct / approve| BQ
    CLS --> GCS[(Cloud Storage folders)]
    BQ --> UI
```

1. A user uploads a PDF in the UI. FastAPI (on Cloud Run) stores it in Cloud Storage.
2. The PDF is split into pages. Each page goes through the Document AI **classifier** (what kind of document is it?) and then the **extractor** (which values does it contain?).
3. Each value gets a confidence score. If everything is ≥ 85%, the results go to **BigQuery**. Otherwise the pipeline extracts once more. If values are still low after that, the document is marked **Needs review**.
4. In the review screen, a person compares each value with its box on the PDF. They can correct or confirm values, re-run the classifier or extractor, and approve.

## Repository layout

| Path | What's there |
|---|---|
| [`frontend/`](frontend/) | Review UI: React + TypeScript + Vite + Tailwind, with react-pdf for the viewer |
| [`docs/api-contract.md`](docs/api-contract.md) | Endpoints and JSON shapes the backend must provide |
| [`scripts/generate_mock_data.py`](scripts/generate_mock_data.py) | Builds the demo data (with real bounding boxes) from the sample PDF |
| [`scripts/demo/`](scripts/demo/) | HTML recreation of the synthetic bundle `TRN-CAP-0001`, plus the script that prints it to PDF and regenerates the demo data |
| `backend/` | *Not started yet.* FastAPI + Document AI pipeline |

## Run the UI

Requires Node.js 22+.

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

By default the UI runs on **mock data**, so no backend is needed. The mock backend starts empty and resets when you reload the page.

**Demo tab:** open **Demo** and click **Run demo** to watch a synthetic 3-page trade bundle (`TRN-CAP-0001.pdf`: tax invoice, packing list, house air waybill) go through the pipeline in real time. Then open it in the review screen, where 164 values have bounding boxes and 2 are set below 85% on purpose.
- Demo data is saved in your browser until you click **Delete demo data**.
- It's never sent to the backend, so it also works when the real API is connected.

**JSON view:** in the review screen, switch the right-hand panel from **Fields** to **JSON** to see the data extracted from each document (tax invoice, packing list, air waybill) or from the whole file. Your corrections are included. Tick **Confidence & boxes** to add each value's score, page and position. You can **Copy** it or **Download** it as `.json`.

To use a real backend, copy `frontend/.env.example` to `frontend/.env.local` and set:

```bash
VITE_USE_MOCK=false
VITE_API_BASE_URL=https://<your-fastapi-service>
```

Other commands (run them in `frontend/`):

```bash
npm run build      # type-check and production build
npm run lint       # oxlint
npm test           # unit tests (vitest)
```

### Regenerating the demo data

```bash
pip install -r scripts/requirements.txt
scripts/demo/build_demo_pdf.sh --preview /tmp/boxes
```

This prints [`scripts/demo/trn-cap-0001.html`](scripts/demo/trn-cap-0001.html) to `frontend/public/samples/TRN-CAP-0001.pdf` with headless Chrome. It then finds every value in the PDF's text layer and writes its real position to `frontend/src/api/mock/fixtures/trn-cap-0001.json`. With `--preview`, it also saves page images with the boxes drawn, so you can check them. On Linux, point it at Chrome with `CHROME=google-chrome`.

If you have the original `TRN-CAP-0001.pdf`, you can use it instead: `python3 scripts/generate_mock_data.py path/to/TRN-CAP-0001.pdf --preview /tmp/boxes`.

## Project tracking

Work is planned in [GitHub Issues](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues), under the milestone **MVP: Review UI with mock data**. Open design questions for the backend are in [#10](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/10).
