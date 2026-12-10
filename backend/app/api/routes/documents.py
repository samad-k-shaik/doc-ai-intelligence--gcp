"""Endpoints from docs/api-contract.md."""

import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, UploadFile, status

from app.dependencies import Services, get_services
from app.models.schemas import (
    PROCESSING_STATUSES,
    DocumentDetail,
    DocumentStatus,
    DocumentSummary,
    FieldCorrection,
    PdfUrl,
    ProcessTask,
    utcnow,
)
from app.pipeline.scoring import score
from app.services import storage as paths
from app.services.pdf_splitter import InvalidPdfError, count_pages

router = APIRouter(prefix="/documents", tags=["documents"])
Svc = Annotated[Services, Depends(get_services)]


def _get_or_404(svc: Services, doc_id: str) -> DocumentDetail:
    doc = svc.repo.get(doc_id)
    if doc is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found")
    return doc


def _ensure_editable(doc: DocumentDetail) -> None:
    if doc.status in PROCESSING_STATUSES:
        raise HTTPException(status.HTTP_409_CONFLICT, "Document is still processing")
    if doc.approved_at is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Document is already approved")


@router.post("", status_code=status.HTTP_201_CREATED, response_model=DocumentSummary, response_model_by_alias=True)
async def upload_document(file: UploadFile, background: BackgroundTasks, svc: Svc) -> DocumentSummary:
    data = await file.read()
    if len(data) > svc.settings.max_upload_bytes:
        limit = svc.settings.max_upload_mb
        raise HTTPException(413, f"File is larger than {limit} MB")
    if not data.startswith(b"%PDF"):
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Only PDF files are accepted")
    try:
        count_pages(data)  # fail fast on a broken PDF
    except InvalidPdfError as exc:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, str(exc)) from exc

    doc_id = f"doc-{uuid.uuid4().hex[:12]}"
    file_name = file.filename or "upload.pdf"
    svc.storage.upload(svc.settings.gcs_bucket, paths.original_path(doc_id, file_name), data, "application/pdf")
    doc = svc.repo.save(DocumentDetail(id=doc_id, file_name=file_name, size_bytes=len(data)))
    svc.dispatcher.dispatch(ProcessTask(document_id=doc_id), background)
    return doc.summary()


@router.get("", response_model=list[DocumentSummary], response_model_by_alias=True)
def list_documents(svc: Svc, status: DocumentStatus | None = None) -> list[DocumentSummary]:
    return [d.summary() for d in svc.repo.list(status)]


@router.get("/{doc_id}", response_model=DocumentDetail, response_model_by_alias=True)
def get_document(doc_id: str, svc: Svc) -> DocumentDetail:
    return _get_or_404(svc, doc_id)


@router.get("/{doc_id}/pdf-url", response_model=PdfUrl, response_model_by_alias=True)
def get_pdf_url(doc_id: str, svc: Svc) -> PdfUrl:
    doc = _get_or_404(svc, doc_id)
    url, expires = svc.storage.signed_url(svc.settings.gcs_bucket, paths.original_path(doc.id, doc.file_name))
    return PdfUrl(url=url, expires_at=expires)


@router.patch("/{doc_id}/fields/{field_id}", response_model=DocumentDetail, response_model_by_alias=True)
def correct_field(doc_id: str, field_id: str, body: FieldCorrection, svc: Svc) -> DocumentDetail:
    doc = _get_or_404(svc, doc_id)
    _ensure_editable(doc)
    field = next((f for f in doc.all_fields() if f.id == field_id), None)
    if field is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Field not found")
    if not field.corrected:
        field.original_value = field.value
    field.value = body.value
    field.corrected = True  # sending the current value = "reviewer confirmed it"
    # TODO(#11): record who made the correction (IAP header) and when, in an audit trail.
    score(doc, svc.settings.confidence_threshold)
    doc.exported_at = None  # BigQuery has the old value; Approve writes the new one
    return svc.repo.save(doc)


def _rerun(
    doc_id: str, mode: str, new_status: DocumentStatus, svc: Services, background: BackgroundTasks
) -> DocumentSummary:
    doc = _get_or_404(svc, doc_id)
    _ensure_editable(doc)
    doc.status = new_status
    svc.repo.save(doc)
    svc.dispatcher.dispatch(ProcessTask(document_id=doc_id, mode=mode), background)
    return doc.summary()


@router.post("/{doc_id}/reclassify", response_model=DocumentSummary, response_model_by_alias=True)
def reclassify(doc_id: str, background: BackgroundTasks, svc: Svc) -> DocumentSummary:
    return _rerun(doc_id, "reclassify", DocumentStatus.CLASSIFYING, svc, background)


@router.post("/{doc_id}/reextract", response_model=DocumentSummary, response_model_by_alias=True)
def reextract(doc_id: str, background: BackgroundTasks, svc: Svc) -> DocumentSummary:
    return _rerun(doc_id, "reextract", DocumentStatus.EXTRACTING, svc, background)


@router.post("/{doc_id}/approve", response_model=DocumentSummary, response_model_by_alias=True)
def approve(doc_id: str, svc: Svc) -> DocumentSummary:
    doc = _get_or_404(svc, doc_id)
    _ensure_editable(doc)
    if doc.status == DocumentStatus.FAILED:
        raise HTTPException(status.HTTP_409_CONFLICT, "A failed document cannot be approved")
    # A document that completed on its own was written when it completed. Write it again only if its
    # values changed since then; otherwise BigQuery would get every row twice.
    if doc.exported_at is None:
        svc.bigquery.write_document(doc)  # TODO(#11): pass approved_by from the IAP identity
        doc.exported_at = utcnow()
    doc.status = DocumentStatus.COMPLETED
    doc.approved_at = utcnow()
    return svc.repo.save(doc).summary()
