"""Builds every service once at startup and hands them to routes via Depends."""

from dataclasses import dataclass

from fastapi import Request

from app.config import Settings
from app.pipeline.orchestrator import Pipeline
from app.services.bigquery import BigQueryWriter, build_bigquery_writer
from app.services.docai import DocAiClient, build_docai_client
from app.services.repository import DocumentRepository, build_repository
from app.services.storage import FakeStorage, GcsStorage, Storage
from app.services.tasks import CloudTasksDispatcher, InlineDispatcher, TaskDispatcher


@dataclass
class Services:
    settings: Settings
    repo: DocumentRepository
    storage: Storage
    docai: DocAiClient
    bigquery: BigQueryWriter
    pipeline: Pipeline
    dispatcher: TaskDispatcher


def build_services(settings: Settings) -> Services:
    repo = build_repository(settings)
    storage: Storage = GcsStorage(settings) if settings.gcp_mode == "gcp" else FakeStorage(settings.public_base_url)
    docai = build_docai_client(settings)
    bigquery = build_bigquery_writer(settings)
    pipeline = Pipeline(settings, repo, storage, docai, bigquery)
    dispatcher: TaskDispatcher = (
        CloudTasksDispatcher(settings) if settings.task_mode == "cloud_tasks" else InlineDispatcher(pipeline.run)
    )
    return Services(settings, repo, storage, docai, bigquery, pipeline, dispatcher)


def get_services(request: Request) -> Services:
    return request.app.state.services
