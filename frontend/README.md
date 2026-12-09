# Review UI

React + TypeScript + Vite + Tailwind CSS. See the [root README](../README.md) for setup and the [API contract](../docs/api-contract.md) for the data shapes.

## Structure

```
src/
  api/            client interface, HTTP client, contract types, mock backend
    mock/         in-memory backend + fixtures generated from the sample PDF
  components/     shared UI (buttons, badges, dialog, layout)
  features/
    upload/       drop zone + session upload list
    review/       PDF viewer with boxes, fields panel, line-item tables, actions
  hooks/          TanStack Query hooks (polling while documents process)
  lib/            pure helpers: confidence rules, statuses, formatting, PDF.js setup
  pages/          Upload, Documents, Review
```

## Notes

- **Mock or real backend:** `VITE_USE_MOCK` (default `true`) decides which client `src/api/index.ts` uses. Both implement `ApiClient`, so no screen code changes when the backend arrives.
- **Boxes:** coordinates are normalized 0–1 and drawn with percentage positions on top of the rendered page, so they stay lined up at any zoom.
- **PDF.js:** import `Document`/`Page` from `src/lib/pdf.ts`, never straight from `react-pdf`. The worker has to be configured in the same module.
- **Lazy loading:** the review screen and PDF.js load only when first needed, which keeps the first load small.
