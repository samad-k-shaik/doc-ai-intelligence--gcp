# Pipeline step 3: Document AI extractor with values, boxes and page numbers

- **GitHub:** [#21](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/21)
- **Labels:** `enhancement`, `backend`
- **Milestone:** MVP: Backend pipeline

## Goal
Run the right extractor for each sub-document and map the result to `ExtractedField` and `LineItemTable`, including the **bounding boxes** the review UI draws.

## Tasks
- [ ] Status `extracting`; increase `attempts` on every run
- [ ] Choose the extractor processor by document type (config map type → processor id, with a default)
- [ ] Map entities as in the "Mapping from Document AI" table in `docs/api-contract.md`:
  - `mentionText` → `value` (as printed, e.g. `1,20,15,761.00`), `normalizedValue.text` → `normalizedValue`
  - `normalizedVertices` → `box` (normalized 0–1, top-left origin)
  - `pageRefs[0].page` + 1 + split offset → `page`
- [ ] Handle Document AI JSON dropping default values: missing `page` means 0, a vertex with no `x` means 0
- [ ] Entities with nested `properties` (e.g. `line_item/quantity`) → table rows; every cell is a full `ExtractedField`
- [ ] Field ids unique within the document (`PATCH …/fields/{fieldId}` uses them)
- [ ] Map extractor keys to UI `label` and `section` for each document type
- [ ] Save the full result to `gs://<bucket>/results/{documentId}/extraction.json`

## Acceptance criteria
- Unit tests for the box/page mapping, including the missing-default cases
- On the sample bundle, the boxes line up with the values in the UI
