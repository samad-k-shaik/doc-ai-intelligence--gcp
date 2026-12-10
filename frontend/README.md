# Review UI

React + TypeScript + Vite + Tailwind CSS. See the [root README](../README.md) for setup and the [API contract](../docs/api-contract.md) for the data shapes.

## Run the UI on its own

`make dev-ui` (or `cd frontend && npm run dev`) runs the UI on **mock data**, so no backend is needed. The mock backend starts empty and resets when you reload the page.

To use the API instead of mock data, run `make dev` from the repo root. Or set `VITE_USE_MOCK=false` in `frontend/.env.local` (see [`.env.example`](.env.example)) and start the API on port 8080: Vite forwards `/api` to it.

Other commands (run them in `frontend/`):

```bash
npm run build      # type-check and production build
npm run lint       # oxlint
npm test           # unit tests (vitest)
```

## Try it

**Demo tab:** open **Demo** and click **Run demo** to watch a synthetic 3-page trade bundle (`TRN-CAP-0001.pdf`: tax invoice, packing list, house air waybill) go through the pipeline in real time. Then open it in the review screen, where 164 values have bounding boxes and 2 are set below 85% on purpose.
- Demo data is saved in your browser until you click **Delete demo data**.
- It's never sent to the backend, so it also works when the real API is connected.
- To rebuild the demo PDF and its data, see [`scripts/README.md`](../scripts/README.md).

**JSON view:** in the review screen, switch the right-hand panel from **Fields** to **JSON** to see the data extracted from each document (tax invoice, packing list, air waybill) or from the whole file. Your corrections are included. Tick **Confidence & boxes** to add each value's score, page and position. You can **Copy** it or **Download** it as `.json`.

## Structure

```
src/
  api/            client interface, HTTP client, contract types
    mock/         in-memory backend (engine, pipeline) + fixture generated from the sample PDF
    demo/         demo seed data layer (Demo tab), wraps the mock or real client
  components/     shared UI (buttons, badges, dialog, layout)
  features/
    upload/       drop zone + session upload list
    review/       PDF viewer with boxes, fields panel, line-item tables, actions
  hooks/          TanStack Query hooks (polling while documents process)
  lib/            pure helpers: confidence rules, statuses, formatting, PDF.js setup
  pages/          Upload, Documents, Review, Demo
```

## Notes

- **Mock or real backend:** `VITE_USE_MOCK` (default `true`) decides which client `src/api/index.ts` uses. Both implement `ApiClient`, so no screen code changes when the backend arrives.
- **Demo data:** `api/demo/demo.ts` wraps whichever client is active. Ids starting with `demo-` are handled in the browser and saved in `localStorage` (key `docai.demo.v1`) until deleted. Everything else goes to the backend.
- **Boxes:** coordinates are normalized 0–1 and drawn with percentage positions on top of the rendered page, so they stay lined up at any zoom.
- **PDF.js:** import `Document`/`Page` from `src/lib/pdf.ts`, never straight from `react-pdf`. The worker has to be configured in the same module.
- **Lazy loading:** the review screen and PDF.js load only when first needed, which keeps the first load small.
