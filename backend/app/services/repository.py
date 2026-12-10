"""Document state store. In-memory for local dev/tests, Firestore on Cloud Run."""

from typing import Protocol

from app.config import Settings
from app.models.schemas import DocumentDetail, DocumentStatus, utcnow


class DocumentRepository(Protocol):
    def save(self, doc: DocumentDetail) -> DocumentDetail: ...
    def get(self, doc_id: str) -> DocumentDetail | None: ...
    def list(self, status: DocumentStatus | None = None) -> list[DocumentDetail]: ...


class InMemoryRepository:
    def __init__(self) -> None:
        self._docs: dict[str, DocumentDetail] = {}

    def save(self, doc: DocumentDetail) -> DocumentDetail:
        doc.updated_at = utcnow()
        self._docs[doc.id] = doc.model_copy(deep=True)
        return doc

    def get(self, doc_id: str) -> DocumentDetail | None:
        doc = self._docs.get(doc_id)
        return doc.model_copy(deep=True) if doc else None

    def list(self, status: DocumentStatus | None = None) -> list[DocumentDetail]:
        docs = [d for d in self._docs.values() if status is None or d.status == status]
        return sorted(docs, key=lambda d: d.uploaded_at, reverse=True)


class FirestoreRepository:
    """One Firestore document per uploaded PDF, stored as the contract JSON."""

    def __init__(self, settings: Settings) -> None:
        from google.cloud import firestore

        self._col = firestore.Client(project=settings.gcp_project_id or None).collection(settings.firestore_collection)

    def save(self, doc: DocumentDetail) -> DocumentDetail:
        doc.updated_at = utcnow()
        self._col.document(doc.id).set(doc.model_dump(mode="json"))
        return doc

    def get(self, doc_id: str) -> DocumentDetail | None:
        snap = self._col.document(doc_id).get()
        return DocumentDetail.model_validate(snap.to_dict()) if snap.exists else None

    def list(self, status: DocumentStatus | None = None) -> list[DocumentDetail]:
        from google.cloud import firestore

        query = self._col
        if status is not None:
            query = query.where(filter=firestore.FieldFilter("status", "==", status.value))
        docs = [DocumentDetail.model_validate(s.to_dict()) for s in query.stream()]
        return sorted(docs, key=lambda d: d.uploaded_at, reverse=True)


def build_repository(settings: Settings) -> DocumentRepository:
    if settings.repository_backend == "firestore":
        return FirestoreRepository(settings)
    return InMemoryRepository()
