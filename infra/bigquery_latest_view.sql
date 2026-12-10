-- extracted_fields_latest: each document's newest values.
--
-- BigQuery tables are append-only, so every write adds a new set of rows. That happens when a
-- document completes, and again if a reviewer corrects a value or re-runs it and then approves.
-- One write shares one loaded_at, so the newest set is the rows with the latest loaded_at per
-- document. Read this view instead of the table.
SELECT *
FROM `{PROJECT_ID}.doc_ai.extracted_fields`
WHERE TRUE
QUALIFY loaded_at = MAX(loaded_at) OVER (PARTITION BY document_id)
