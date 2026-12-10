# Pipeline step 2: Document AI classifier and folders by document type

- **GitHub:** [#20](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/20)
- **Labels:** `enhancement`, `backend`
- **Milestone:** MVP: Backend pipeline

## Goal
Classify each page with the Document AI classifier, then store it in a folder for its type. Pages the classifier is unsure about go to the revalidation bucket.

## Tasks
- [ ] Status `classifying`
- [ ] Call the classifier for each page; take the highest-confidence `entity.type`
- [ ] Confidence ≥ threshold → `gs://<bucket>/classified/{docType}/{documentId}/page-0001.pdf` (diagram: "according to invoice data, create folders")
- [ ] Confidence < threshold → `gs://<revalidation-bucket>/{documentId}/page-0001.pdf`, and the document must not complete automatically
- [ ] Join consecutive pages of the same type into one `SubDocument` (`type`, `label`, `pages`, `classifierConfidence`)
- [ ] Set `documentTypes` (one label per sub-document, in page order)

## Open questions ([#10](https://github.com/samad-k-shaik/doc-ai-intelligence--gcp/issues/10))
- Full list of document classes (diagram shows MD and LOI; the sample has Tax Invoice, Packing List, House Air Waybill)
- What "5×3 = 15" folders means

## Acceptance criteria
- The sample bundle `TRN-CAP-0001.pdf` gives 3 sub-documents: Tax Invoice (p1), Packing List (p2), House Air Waybill (p3)
