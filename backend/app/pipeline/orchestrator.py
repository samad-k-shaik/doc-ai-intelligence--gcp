"""The pipeline from the architecture diagram.

split pages -> classify each page -> GCS folders / revalidation bucket
            -> extract per sub-document -> score
            -> >= 85%: BigQuery (completed)
            -> < 85%, first attempt: extract again
            -> still < 85%: needs_review (human revalidation in the UI)
"""

import logging

from app.config import Settings
from app.models.schemas import DocumentDetail, DocumentStatus, ProcessTask, SubDocument, utcnow
from app.pipeline.scoring import classification_is_low, score
from app.services import storage as paths
from app.services.bigquery import BigQueryWriter
from app.services.docai import DocAiClient
from app.services.docai_mapping import humanize, map_classification, map_extraction
from app.services.pdf_splitter import merge_pages, split_pages
from app.services.repository import DocumentRepository
from app.services.storage import Storage

log = logging.getLogger(__name__)


class Pipeline:
    def __init__(
        self,
        settings: Settings,
        repo: DocumentRepository,
        storage: Storage,
        docai: DocAiClient,
        bigquery: BigQueryWriter,
    ) -> None:
        self.s = settings
        self.repo = repo
        self.storage = storage
        self.docai = docai
        self.bq = bigquery

    # ------------------------------------------------------------------ entry point

    def run(self, task: ProcessTask) -> None:
        doc = self.repo.get(task.document_id)
        if doc is None:
            log.warning("Document %s not found", task.document_id)
            return
        try:
            mode = self._first_step(doc, task.mode)
            doc.exported_at = None  # new values are coming; BigQuery doesn't have them yet
            if mode == "full":
                self._split(doc)
            if mode in ("full", "reclassify"):
                self._classify(doc)
            # The automatic retry only happens on the first (full) run.
            max_attempts = self.s.max_extraction_attempts if mode == "full" else 1
            self._extract_and_score(doc, max_attempts)
        except Exception as exc:  # any step failing marks the document as failed
            log.exception("Pipeline failed for %s", doc.id)
            doc.status = DocumentStatus.FAILED
            doc.error = str(exc)
            self.repo.save(doc)

    @staticmethod
    def _first_step(doc: DocumentDetail, mode: str) -> str:
        """A re-run can't skip a step that never finished, e.g. when the classifier failed last time."""
        if doc.page_count is None:
            return "full"  # the PDF was never split
        if mode == "reextract" and not doc.sub_documents:
            return "reclassify"  # the pages were never classified
        return mode

    # ------------------------------------------------------------------ steps

    def _set_status(self, doc: DocumentDetail, status: DocumentStatus) -> None:
        doc.status = status
        doc.error = None
        self.repo.save(doc)

    def _split(self, doc: DocumentDetail) -> None:
        self._set_status(doc, DocumentStatus.SPLITTING)
        original = self.storage.download(self.s.gcs_bucket, paths.original_path(doc.id, doc.file_name))
        pages = split_pages(original)
        for i, page_pdf in enumerate(pages, start=1):
            self.storage.upload(self.s.gcs_bucket, paths.split_path(doc.id, i), page_pdf, "application/pdf")
        doc.page_count = len(pages)
        self.repo.save(doc)

    def _page(self, doc: DocumentDetail, page: int) -> bytes:
        return self.storage.download(self.s.gcs_bucket, paths.split_path(doc.id, page))

    def _classify(self, doc: DocumentDetail) -> None:
        self._set_status(doc, DocumentStatus.CLASSIFYING)
        subs: list[SubDocument] = []
        for page in range(1, (doc.page_count or 0) + 1):
            page_pdf = self._page(doc, page)
            doc_type, conf = map_classification(self.docai.classify(page_pdf))

            # Diagram: classifier -> "according to invoice data, create folders" / revalidation bucket
            if conf >= self.s.classifier_threshold:
                self.storage.upload(
                    self.s.gcs_bucket, paths.classified_path(doc_type, doc.id, page), page_pdf, "application/pdf"
                )
            else:
                self.storage.upload(
                    self.s.gcs_revalidation_bucket, paths.revalidation_path(doc.id, page), page_pdf, "application/pdf"
                )

            # Consecutive pages with the same type form one sub-document.
            # TODO(#10 Q6): consider the Document AI splitter to find real document boundaries.
            if subs and subs[-1].type == doc_type:
                subs[-1].pages.append(page)
                subs[-1].classifier_confidence = min(subs[-1].classifier_confidence, conf)
            else:
                subs.append(
                    SubDocument(
                        id=f"{doc_type}-{len(subs) + 1}",
                        type=doc_type,
                        label=humanize(doc_type).title(),
                        pages=[page],
                        classifier_confidence=conf,
                    )
                )
        doc.sub_documents = subs
        doc.document_types = [s.label for s in subs]
        self.repo.save(doc)

    def _extract_and_score(self, doc: DocumentDetail, max_attempts: int) -> None:
        if not doc.sub_documents:
            # Never mark a file "completed" with no values.
            raise ValueError("No documents were found in this file, so there was nothing to extract.")
        for attempt in range(1, max_attempts + 1):
            self._set_status(doc, DocumentStatus.EXTRACTING)
            doc.attempts += 1
            for sub in doc.sub_documents:
                pdf = merge_pages([self._page(doc, p) for p in sub.pages])
                result = self.docai.extract(pdf, sub.type)
                # New results replace current values, including corrections (contract).
                sub.fields, sub.tables = map_extraction(result, sub.id, split_offset=sub.pages[0] - 1)

            self._set_status(doc, DocumentStatus.SCORING)
            score(doc, self.s.confidence_threshold)
            self._save_result(doc)

            if doc.low_confidence_count == 0 and not classification_is_low(doc, self.s.classifier_threshold):
                self.bq.write_document(doc)
                doc.exported_at = utcnow()
                self._set_status(doc, DocumentStatus.COMPLETED)
                return
            if attempt < max_attempts:
                log.info("Document %s: %d low values, retrying extraction", doc.id, doc.low_confidence_count)

        self._set_status(doc, DocumentStatus.NEEDS_REVIEW)

    def _save_result(self, doc: DocumentDetail) -> None:
        """Keep the full result with boxes in GCS (the review UI needs it; BigQuery is not enough)."""
        self.storage.upload(
            self.s.gcs_bucket,
            paths.result_path(doc.id),
            paths.to_json_bytes(doc.model_dump(mode="json", by_alias=True)),
            "application/json",
        )
