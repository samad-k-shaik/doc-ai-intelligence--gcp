"""Confidence rules (diagram: confidence_score ~85% -> BQ, otherwise back to the extractor)."""

from statistics import fmean

from app.models.schemas import DocumentDetail, ExtractedField


def is_low(field: ExtractedField, threshold: float) -> bool:
    """Low = below threshold and not corrected/confirmed by a reviewer."""
    return field.confidence < threshold and not field.corrected


def score(doc: DocumentDetail, threshold: float) -> None:
    """Fill sub-document confidence, overallConfidence and lowConfidenceCount in place."""
    for sub in doc.sub_documents:
        values = [f.confidence for f in sub.fields] + [
            c.confidence for t in sub.tables for r in t.rows for c in r.cells.values()
        ]
        sub.confidence = round(fmean(values), 4) if values else 0.0

    fields = doc.all_fields()
    doc.overall_confidence = round(fmean(f.confidence for f in fields), 4) if fields else None
    doc.low_confidence_count = sum(is_low(f, threshold) for f in fields)


def classification_is_low(doc: DocumentDetail, threshold: float) -> bool:
    return any(sub.classifier_confidence < threshold for sub in doc.sub_documents)
