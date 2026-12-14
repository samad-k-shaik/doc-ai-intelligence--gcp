"""Cloud Storage access.

Object layout in the main bucket:
    originals/{documentId}/{fileName}                      uploaded PDF
    splits/{documentId}/page-0001.pdf                      one file per page
    classified/{docType}/{documentId}/page-0001.pdf        "create folders according to invoice data"
    results/{documentId}/extraction.json                   contract JSON with boxes (for the review UI)

Revalidation bucket:
    {documentId}/page-0001.pdf                             pages with low classifier confidence
"""

import json
from datetime import UTC, datetime, timedelta
from typing import Protocol

from app.config import Settings


class Storage(Protocol):
    def upload(self, bucket: str, path: str, data: bytes, content_type: str) -> str: ...
    def download(self, bucket: str, path: str) -> bytes: ...
    def signed_url(self, bucket: str, path: str, minutes: int = 15) -> tuple[str, datetime]: ...


class FakeStorage:
    """Keeps objects in memory. Used locally and in tests.

    "Signed" URLs point at this backend's own /fake-gcs route (see app/api/routes/fake_gcs.py),
    so the review UI can load the PDF without a GCP account.
    """

    def __init__(self, public_base_url: str = "") -> None:
        self.objects: dict[str, bytes] = {}
        self.public_base_url = public_base_url.rstrip("/")

    def upload(self, bucket: str, path: str, data: bytes, content_type: str) -> str:
        uri = f"gs://{bucket or 'local'}/{path}"
        self.objects[uri] = data
        return uri

    def download(self, bucket: str, path: str) -> bytes:
        return self.objects[f"gs://{bucket or 'local'}/{path}"]

    def signed_url(self, bucket: str, path: str, minutes: int = 15) -> tuple[str, datetime]:
        expires = datetime.now(UTC) + timedelta(minutes=minutes)
        return f"{self.public_base_url}/fake-gcs/{bucket or 'local'}/{path}", expires


class GcsStorage:
    def __init__(self, settings: Settings) -> None:
        from google.cloud import storage

        self._client = storage.Client(project=settings.gcp_project_id or None)

    def upload(self, bucket: str, path: str, data: bytes, content_type: str) -> str:
        blob = self._client.bucket(bucket).blob(path)
        blob.upload_from_string(data, content_type=content_type)
        return f"gs://{bucket}/{path}"

    def download(self, bucket: str, path: str) -> bytes:
        return self._client.bucket(bucket).blob(path).download_as_bytes()

    def signed_url(self, bucket: str, path: str, minutes: int = 15) -> tuple[str, datetime]:
        # On Cloud Run there is no private key: V4 signing goes through the IAM signBlob API.
        # The runtime service account needs roles/iam.serviceAccountTokenCreator on itself.
        import google.auth
        from google.auth.transport import requests as gauth_requests

        # An impersonated local login (gcloud ... --impersonate-service-account) needs a scope; Cloud Run ignores it.
        credentials, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/cloud-platform"])
        credentials.refresh(gauth_requests.Request())
        expires = datetime.now(UTC) + timedelta(minutes=minutes)
        url = (
            self._client.bucket(bucket)
            .blob(path)
            .generate_signed_url(
                version="v4",
                expiration=timedelta(minutes=minutes),
                method="GET",
                service_account_email=getattr(credentials, "service_account_email", None),
                access_token=credentials.token,
            )
        )
        return url, expires


# --- Path helpers (keep the layout in one place) ---


def original_path(doc_id: str, file_name: str) -> str:
    return f"originals/{doc_id}/{file_name}"


def split_path(doc_id: str, page: int) -> str:
    return f"splits/{doc_id}/page-{page:04d}.pdf"


def classified_path(doc_type: str, doc_id: str, page: int) -> str:
    return f"classified/{doc_type}/{doc_id}/page-{page:04d}.pdf"


def revalidation_path(doc_id: str, page: int) -> str:
    return f"{doc_id}/page-{page:04d}.pdf"


def result_path(doc_id: str) -> str:
    return f"results/{doc_id}/extraction.json"


def to_json_bytes(obj: object) -> bytes:
    return json.dumps(obj, ensure_ascii=False, indent=2).encode("utf-8")
