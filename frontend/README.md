# Review UI

React + TypeScript + Vite + Tailwind CSS. See the [root README](../README.md) for setup and the [API contract](../docs/api-contract.md) for the data shapes.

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
