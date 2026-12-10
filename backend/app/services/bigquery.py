"""Write final values (including corrections) to BigQuery. Schema: infra/bigquery_schema.json (repo root)."""

from typing import Protocol

from app.config import Settings
from app.models.schemas import DocumentDetail, utcnow


class BigQueryWriter(Protocol):
    def write_document(self, doc: DocumentDetail, approved_by: str | None = None) -> None: ...


def to_rows(doc: DocumentDetail, approved_by: str | None = None) -> list[dict]:
    """One row per value. Keeps page + box so BigQuery can be traced back to the PDF."""
    loaded_at = utcnow().isoformat()
    rows: list[dict] = []
    for sub in doc.sub_documents:
        sub_fields = list(sub.fields)
        for table in sub.tables:
            for row in table.rows:
                sub_fields.extend(row.cells.values())
        for f in sub_fields:
            rows.append(
                {
                    "document_id": doc.id,
                    "file_name": doc.file_name,
                    "sub_document_id": sub.id,
                    "document_type": sub.type,
                    "field_id": f.id,
                    "field_key": f.key,
                    "value": f.value,
                    "normalized_value": f.normalized_value,
                    "confidence": f.confidence,
                    "page": f.page,
                    "box_x": f.box.x if f.box else None,
                    "box_y": f.box.y if f.box else None,
                    "box_width": f.box.width if f.box else None,
                    "box_height": f.box.height if f.box else None,
                    "corrected": f.corrected,
                    "original_value": f.original_value,
                    "approved_by": approved_by,
                    "loaded_at": loaded_at,
                }
            )
    return rows


class GcpBigQueryWriter:
    def __init__(self, settings: Settings) -> None:
        from google.cloud import bigquery

        self._client = bigquery.Client(project=settings.gcp_project_id or None)
        self._table = f"{self._client.project}.{settings.bq_dataset}.{settings.bq_table}"

    def write_document(self, doc: DocumentDetail, approved_by: str | None = None) -> None:
        rows = to_rows(doc, approved_by)
        if not rows:
            return
        # TODO(idempotency): re-approving should not duplicate rows. Consider a MERGE on document_id
        # or a load job into a partition, instead of streaming inserts.
        errors = self._client.insert_rows_json(self._table, rows)
        if errors:
            raise RuntimeError(f"BigQuery insert failed: {errors}")


class FakeBigQueryWriter:
    def __init__(self) -> None:
        self.rows: list[dict] = []

    def write_document(self, doc: DocumentDetail, approved_by: str | None = None) -> None:
        self.rows.extend(to_rows(doc, approved_by))


def build_bigquery_writer(settings: Settings) -> BigQueryWriter:
    return GcpBigQueryWriter(settings) if settings.gcp_mode == "gcp" else FakeBigQueryWriter()
