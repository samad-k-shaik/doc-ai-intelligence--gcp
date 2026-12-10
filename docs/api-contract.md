# API contract: Review UI ↔ FastAPI backend

**Status:** draft v0.1. The backend team should review it. Tracked in [#2](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/2); open design questions are in [#10](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/10).

The frontend is built against this contract with mock data (`VITE_USE_MOCK=true`). Once the backend implements it, switching is a config change: `VITE_USE_MOCK=false`. The UI then calls the API at `/api` on its own address.

TypeScript source of truth: [`frontend/src/api/types.ts`](../frontend/src/api/types.ts).

---

## Conventions

| Topic | Rule |
|---|---|
| Base path | Every endpoint is under `/api`, e.g. `GET /api/documents`. One service serves the UI and the API at the same address. |
| Format | JSON with `camelCase` keys. Timestamps are ISO 8601 in UTC. |
| Errors | A non-2xx status with `{"detail": "Human readable message"}` (the FastAPI default). The UI shows `detail` to the user. |
| CORS | Not needed: the UI and the API share one address. The API still allows `http://localhost:5173`, for running the UI's dev server against an API elsewhere. |
| Long work | Never inside a request. `POST /api/documents` returns right away and the pipeline runs in the background (Pub/Sub or Cloud Tasks). The UI checks the status every 1.5 s while a document is processing. |
| Confidence | A number from 0 to 1. The UI treats **< 0.85** as "needs review". |
| Pages | 1-based and relative to the **original uploaded PDF**, never to the split per-page file. |
| Boxes | Normalized 0–1 with the origin at the **top-left** of the page. This is the same coordinate system as Document AI `normalizedVertices`. |
| Values | `value` is the text **as printed**, so Indian grouping is kept (e.g. `1,20,15,761.00`). Machine-friendly forms go in `normalizedValue`. |
| Reserved ids | Document ids starting with `demo-` belong to the UI's demo data, which stays in the browser. The backend must never issue such ids. |

## Document status

```mermaid
stateDiagram-v2
    [*] --> uploaded
    uploaded --> splitting
    splitting --> classifying
    classifying --> extracting
    extracting --> scoring
    scoring --> completed: every value ≥ 85%
    scoring --> extracting: some value < 85%, first attempt (automatic retry)
    scoring --> needs_review: still < 85% after the retry
    needs_review --> classifying: POST /reclassify
    needs_review --> extracting: POST /reextract
    needs_review --> completed: POST /approve
    splitting --> failed
    classifying --> failed
    extracting --> failed
```

| Status | Meaning |
|---|---|
| `uploaded` | Stored in GCS, waiting for the pipeline |
| `splitting` | Counting pages and splitting the PDF |
| `classifying` | Document AI classifier running |
| `extracting` | Document AI extractor running |
| `scoring` | Confidence check |
| `completed` | Every value ≥ 85%, or a reviewer approved it |
| `needs_review` | At least one value is still < 85% after the automatic retry |
| `failed` | Processing stopped; `error` says why |

---

## Endpoints

### `POST /api/documents`: upload

`multipart/form-data` with one field, `file` (PDF, max 20 MB). The UI sends one request per file.

**201** → `DocumentSummary` with `status: "uploaded"`.
**413** if the file is too large; **415** if it isn't a PDF.

### `GET /api/documents`: list

Optional query `?status=needs_review`. Returns `DocumentSummary[]`, newest first.

### `GET /api/documents/{id}`: detail

Returns `DocumentDetail`: the summary plus everything the review screen shows.

### `GET /api/documents/{id}/pdf-url`: original PDF

```json
{ "url": "https://storage.googleapis.com/…&X-Goog-Signature=…", "expiresAt": "2026-12-09T10:15:00Z" }
```

A V4 signed URL for **GET** only, valid for about 15 minutes. The UI caches it for 10 minutes.

### `PATCH /api/documents/{id}/fields/{fieldId}`: correct a value

```json
{ "value": "4,36,385.07" }
```

- Sets `corrected: true`. On the first correction, keeps the old text in `originalValue`.
- Sending the **current** value means "a reviewer confirmed it is right". The field still becomes `corrected: true`.
- Returns the updated `DocumentDetail`, with `lowConfidenceCount` recalculated.
- **409** if the document is processing or already approved.
- `fieldId` can be a key-value field or a table cell; both share one id space.

### `POST /api/documents/{id}/reclassify`: revalidation classifier

### `POST /api/documents/{id}/reextract`: revalidation extractor

Both start a background run and return a `DocumentSummary` with the new status (`classifying` or `extracting`). If an earlier step never finished (the document failed before it was split or classified), the run starts from that step. The new results **replace** the current values, including corrections. The UI warns the user about this. **409** if the document is processing or approved.

### `POST /api/documents/{id}/approve`: approve and send to BigQuery

Sets `status: "completed"` and `approvedAt`, and writes the final values (including corrections) to BigQuery, unless BigQuery already has them unchanged (`exportedAt` is set). After this the document is read-only. Returns a `DocumentSummary`. **409** if the document is processing, already approved, or failed.

---

## Objects

### `DocumentSummary`

```json
{
  "id": "doc-trn-cap-0001",
  "fileName": "TRN-CAP-0001.pdf",
  "sizeBytes": 412345,
  "pageCount": 3,
  "status": "needs_review",
  "documentTypes": ["Tax Invoice", "Packing List", "House Air Waybill"],
  "overallConfidence": 0.931,
  "lowConfidenceCount": 2,
  "attempts": 2,
  "error": null,
  "uploadedAt": "2026-12-09T08:00:00Z",
  "updatedAt": "2026-12-09T08:01:00Z",
  "approvedAt": null,
  "exportedAt": null
}
```

| Field | Notes |
|---|---|
| `pageCount` | `null` until the split step has run |
| `documentTypes` | One label per sub-document, in page order |
| `overallConfidence` | Mean over all values; `null` until scoring is done |
| `lowConfidenceCount` | Values < 0.85 that have **not** been corrected or confirmed |
| `attempts` | Extraction runs so far (the automatic retry counts) |
| `exportedAt` | When these values were last written to BigQuery. `null` if they haven't been yet, or changed since (a correction or a re-run). Each write appends rows; the BigQuery view `extracted_fields_latest` shows only each document's newest values. |

### `DocumentDetail`

`DocumentSummary` plus `subDocuments: SubDocument[]`.

### `SubDocument`

One logical document found in the PDF. For example, the sample bundle has three: the invoice on page 1, the packing list on page 2 and the air waybill on page 3.

```json
{
  "id": "inv",
  "type": "tax_invoice",
  "label": "Tax Invoice",
  "pages": [1],
  "classifierConfidence": 0.97,
  "confidence": 0.93,
  "fields": [ /* ExtractedField */ ],
  "tables": [ /* LineItemTable */ ]
}
```

### `ExtractedField`

```json
{
  "id": "inv.invoice_number",
  "key": "invoice_number",
  "label": "Invoice No.",
  "section": "Invoice details",
  "value": "CAP/2025-26/0727",
  "normalizedValue": null,
  "confidence": 0.96,
  "page": 1,
  "box": { "x": 0.2387, "y": 0.1645, "width": 0.1203, "height": 0.0109 },
  "corrected": false,
  "originalValue": null
}
```

| Field | Notes |
|---|---|
| `id` | Unique within the document; used by `PATCH …/fields/{fieldId}` |
| `section` | Heading the UI groups by (e.g. `Totals`, `Bank details`). `null` for table cells |
| `box` | `null` if the extractor gave no position. The UI still shows the value, marked "no box". |

### `LineItemTable`

Repeating data such as invoice line items or freight charges. Each cell is a full `ExtractedField`, so it has its own box, confidence and correction state.

```json
{
  "id": "inv.items",
  "label": "Line items",
  "columns": [
    { "key": "description", "label": "Description", "align": "left" },
    { "key": "quantity", "label": "Qty", "align": "right" }
  ],
  "rows": [
    { "id": "inv.items.r1", "cells": { "description": { /* ExtractedField */ }, "quantity": { /* ExtractedField */ } } }
  ]
}
```

---

## Mapping from Document AI

How the backend turns a Document AI `Document` (JSON/REST form) into this contract:

| Contract | Document AI |
|---|---|
| `SubDocument.type` | Classifier `entity.type` |
| `SubDocument.classifierConfidence` | Classifier `entity.confidence` |
| `ExtractedField.key` | Extractor `entity.type` |
| `ExtractedField.value` | `entity.mentionText` |
| `ExtractedField.normalizedValue` | `entity.normalizedValue.text` (when present) |
| `ExtractedField.confidence` | `entity.confidence` |
| `ExtractedField.page` | `entity.pageAnchor.pageRefs[0].page` **+ 1 + offset of the split file in the original PDF** |
| `ExtractedField.box` | Min/max of `entity.pageAnchor.pageRefs[0].boundingPoly.normalizedVertices` |
| Table rows | Parent entities with nested `properties` (e.g. `line_item` → `line_item/quantity`) |

> **Watch out — default values are omitted in JSON.** Document AI's JSON drops fields whose value is the default. So `"page"` is **missing** for page 0, and a vertex at the left edge has no `"x"`. Treat a missing value as `0`.

```python
def to_box(entity: dict) -> dict | None:
    refs = entity.get("pageAnchor", {}).get("pageRefs", [])
    vertices = refs[0].get("boundingPoly", {}).get("normalizedVertices", []) if refs else []
    if not vertices:
        return None
    xs = [v.get("x", 0.0) for v in vertices]
    ys = [v.get("y", 0.0) for v in vertices]
    return {"x": min(xs), "y": min(ys), "width": max(xs) - min(xs), "height": max(ys) - min(ys)}


def to_page(entity: dict, split_offset: int) -> int | None:
    """split_offset = 0-based index of the split file's first page in the original PDF."""
    refs = entity.get("pageAnchor", {}).get("pageRefs", [])
    if not refs:
        return None
    return int(refs[0].get("page", 0)) + 1 + split_offset
```

## What the backend must store

The current architecture writes only final values to BigQuery. The review screen also needs:

1. **The original PDF** in GCS, so it can be shown with a signed URL.
2. **The extraction result with boxes** for each document, e.g. `gs://<bucket>/results/<documentId>/extraction.json`. This can be the raw Document AI output or this contract's JSON.
3. **Corrections and approvals**, with who made them and when (see auth, [#11](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/11)).

## GCS bucket CORS

PDF.js fetches the signed URL from the browser, so the bucket needs CORS:

```json
[
  {
    "origin": ["https://<cloud-run-service-url>", "http://localhost:5173"],
    "method": ["GET"],
    "responseHeader": ["Content-Type", "Content-Length", "Content-Range", "Accept-Ranges"],
    "maxAgeSeconds": 3600
  }
]
```

The origin is the app's own address (the Cloud Run service URL). `infra/setup.sh` applies [`infra/cors.json`](../infra/cors.json).
