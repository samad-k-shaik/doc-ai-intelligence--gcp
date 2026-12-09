# Doc AI Intelligence (GCP)

Document processing for bank document bundles (tax invoice, packing list, air waybill, …) using Google Document AI.

- **Backend:** FastAPI on Cloud Run. It splits each PDF into pages, classifies and extracts them with Document AI, scores confidence, then sends results to GCS and BigQuery.
- **Frontend:** a review UI to upload PDFs and check the extracted data against the original document, with a bounding box on each value.

Work is tracked in [GitHub Issues](../../issues).
