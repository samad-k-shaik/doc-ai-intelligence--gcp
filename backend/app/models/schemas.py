"""Pydantic models that mirror docs/api-contract.md (camelCase JSON on the wire)."""

from datetime import UTC, datetime
from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel


def utcnow() -> datetime:
    return datetime.now(UTC)


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class DocumentStatus(StrEnum):
    UPLOADED = "uploaded"
    SPLITTING = "splitting"
    CLASSIFYING = "classifying"
    EXTRACTING = "extracting"
    SCORING = "scoring"
    COMPLETED = "completed"
    NEEDS_REVIEW = "needs_review"
    FAILED = "failed"


PROCESSING_STATUSES = {
    DocumentStatus.UPLOADED,
    DocumentStatus.SPLITTING,
    DocumentStatus.CLASSIFYING,
    DocumentStatus.EXTRACTING,
    DocumentStatus.SCORING,
}


class Box(CamelModel):
    """Normalized 0-1, origin top-left (same as Document AI normalizedVertices)."""

    x: float
    y: float
    width: float
    height: float


class ExtractedField(CamelModel):
    id: str
    key: str
    label: str
    section: str | None = None
    value: str
    normalized_value: str | None = None
    confidence: float
    page: int | None = None  # 1-based, relative to the ORIGINAL uploaded PDF
    box: Box | None = None
    corrected: bool = False
    original_value: str | None = None


class TableColumn(CamelModel):
    key: str
    label: str
    align: Literal["left", "right"] = "left"


class TableRow(CamelModel):
    id: str
    cells: dict[str, ExtractedField]


class LineItemTable(CamelModel):
    id: str
    label: str
    columns: list[TableColumn]
    rows: list[TableRow]


class SubDocument(CamelModel):
    id: str
    type: str
    label: str
    pages: list[int]
    classifier_confidence: float
    confidence: float = 0.0  # mean of this sub-document's values; 0 until scored
    fields: list[ExtractedField] = Field(default_factory=list)
    tables: list[LineItemTable] = Field(default_factory=list)


class DocumentSummary(CamelModel):
    id: str
    file_name: str
    size_bytes: int
    page_count: int | None = None
    status: DocumentStatus = DocumentStatus.UPLOADED
    document_types: list[str] = Field(default_factory=list)
    overall_confidence: float | None = None
    low_confidence_count: int = 0
    attempts: int = 0
    error: str | None = None
    uploaded_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)
    approved_at: datetime | None = None
    # When these values were last written to BigQuery. Cleared when they change (a correction or a
    # re-run), so Approve knows whether BigQuery already has them.
    exported_at: datetime | None = None


class DocumentDetail(DocumentSummary):
    sub_documents: list[SubDocument] = Field(default_factory=list)

    def summary(self) -> DocumentSummary:
        return DocumentSummary.model_validate(self.model_dump(exclude={"sub_documents"}))

    def all_fields(self) -> list[ExtractedField]:
        """Every key-value field and table cell (they share one id space)."""
        out: list[ExtractedField] = []
        for sub in self.sub_documents:
            out.extend(sub.fields)
            for table in sub.tables:
                for row in table.rows:
                    out.extend(row.cells.values())
        return out


# --- Request / response bodies ---


class FieldCorrection(CamelModel):
    value: str


class PdfUrl(CamelModel):
    url: str
    expires_at: datetime


class ProcessTask(CamelModel):
    """Body of the internal pipeline task (Cloud Tasks -> /internal/tasks/process)."""

    document_id: str
    mode: Literal["full", "reclassify", "reextract"] = "full"
