"""Document AI classifier and extractor clients.

Both return the Document as a JSON dict (camelCase), which docai_mapping.py turns
into contract objects.
"""

import json
from typing import Protocol

from app.config import Settings


class DocAiClient(Protocol):
    def classify(self, pdf_bytes: bytes) -> dict: ...
    def extract(self, pdf_bytes: bytes, doc_type: str) -> dict: ...


class GcpDocAiClient:
    def __init__(self, settings: Settings) -> None:
        from google.api_core.client_options import ClientOptions
        from google.cloud import documentai

        self._s = settings
        self._documentai = documentai
        self._client = documentai.DocumentProcessorServiceClient(
            client_options=ClientOptions(api_endpoint=f"{settings.gcp_location}-documentai.googleapis.com")
        )

    def _process(self, processor_id: str, pdf_bytes: bytes) -> dict:
        name = self._client.processor_path(self._s.gcp_project_id, self._s.gcp_location, processor_id)
        request = self._documentai.ProcessRequest(
            name=name,
            raw_document=self._documentai.RawDocument(content=pdf_bytes, mime_type="application/pdf"),
        )
        result = self._client.process_document(request=request)
        return json.loads(self._documentai.Document.to_json(result.document))

    def classify(self, pdf_bytes: bytes) -> dict:
        return self._process(self._s.docai_classifier_id, pdf_bytes)

    def extract(self, pdf_bytes: bytes, doc_type: str) -> dict:
        processor_id = self._s.docai_extractor_ids.get(doc_type) or self._s.docai_default_extractor_id
        if not processor_id:
            raise ValueError(f"No extractor configured for document type '{doc_type}'")
        return self._process(processor_id, pdf_bytes)


class FakeDocAiClient:
    """Returns canned results so the whole pipeline runs without GCP."""

    def classify(self, pdf_bytes: bytes) -> dict:
        return {"entities": [{"type": "tax_invoice", "confidence": 0.97}]}

    def extract(self, pdf_bytes: bytes, doc_type: str) -> dict:
        def vertices(x0: float, y0: float, x1: float, y1: float) -> list[dict]:
            return [{"x": x0, "y": y0}, {"x": x1, "y": y0}, {"x": x1, "y": y1}, {"x": x0, "y": y1}]

        def ent(type_: str, text: str, conf: float, box: tuple[float, float, float, float]) -> dict:
            return {
                "type": type_,
                "mentionText": text,
                "confidence": conf,
                "pageAnchor": {"pageRefs": [{"boundingPoly": {"normalizedVertices": vertices(*box)}}]},
            }

        return {
            "entities": [
                ent("invoice_number", "INV-0001", 0.96, (0.24, 0.16, 0.36, 0.17)),
                ent("invoice_date", "09-12-2026", 0.92, (0.70, 0.16, 0.80, 0.17)),
                ent("total_amount", "1,20,15,761.00", 0.93, (0.70, 0.80, 0.85, 0.81)),
                {
                    "type": "line_item",
                    "confidence": 0.9,
                    "properties": [
                        ent("line_item/description", "Steel bolts", 0.95, (0.10, 0.40, 0.40, 0.41)),
                        ent("line_item/quantity", "500", 0.91, (0.60, 0.40, 0.65, 0.41)),
                    ],
                },
            ]
        }


def build_docai_client(settings: Settings) -> DocAiClient:
    return GcpDocAiClient(settings) if settings.gcp_mode == "gcp" else FakeDocAiClient()
