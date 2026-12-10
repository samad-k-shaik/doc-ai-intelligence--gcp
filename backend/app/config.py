"""Application settings, read from environment variables (or backend/.env)."""

from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # --- General ---
    app_name: str = "doc-ai-intelligence-backend"
    environment: Literal["local", "dev", "prod"] = "local"
    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:5173"])
    max_upload_mb: int = 20
    # Fake mode only: prefix of the local PDF URLs. Empty = same address as the UI (/fake-gcs/...).
    public_base_url: str = ""
    # Folder with the built UI (frontend/dist). Set in the Docker image; empty = serve the API only.
    frontend_dist: str = ""

    # --- GCP ---
    gcp_project_id: str = ""
    gcp_location: str = "us"  # Document AI location: "us" or "eu"
    region: str = "asia-south1"  # Cloud Run / Cloud Tasks region

    # Buckets (see diagram: one for classified folders, one for revalidation)
    gcs_bucket: str = ""  # originals, page splits, results, classified folders
    gcs_revalidation_bucket: str = ""  # pages the classifier is unsure about

    # Document AI processors
    docai_classifier_id: str = ""
    # Extractor per document type, e.g. {"tax_invoice": "abc123", "packing_list": "def456"}
    docai_extractor_ids: dict[str, str] = Field(default_factory=dict)
    docai_default_extractor_id: str = ""

    # BigQuery
    bq_dataset: str = "doc_ai"
    bq_table: str = "extracted_fields"

    # --- Pipeline rules ---
    confidence_threshold: float = 0.85
    classifier_threshold: float = 0.85
    max_extraction_attempts: int = 2  # first run + one automatic retry

    # --- Infrastructure choices ---
    # memory: local dev / tests. firestore: Cloud Run.
    repository_backend: Literal["memory", "firestore"] = "memory"
    firestore_collection: str = "documents"
    # fake: no GCP calls at all (local dev / tests). gcp: real services.
    gcp_mode: Literal["fake", "gcp"] = "fake"
    # inline: FastAPI BackgroundTasks. cloud_tasks: enqueue HTTP task to /internal/tasks/process.
    task_mode: Literal["inline", "cloud_tasks"] = "inline"
    cloud_tasks_queue: str = "doc-pipeline"
    service_url: str = ""  # public URL of this service, used as Cloud Tasks target
    tasks_service_account: str = ""  # SA that signs the Cloud Tasks OIDC token
    # Check the Cloud Tasks token on /internal/tasks/process. Users can reach this service (it serves
    # the UI), so leave it on unless Cloud Run's own IAM check already guards the route.
    verify_task_token: bool = True

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    return Settings()
