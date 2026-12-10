"""Endpoints called by GCP, not by the UI."""

from typing import Annotated

from fastapi import APIRouter, Depends

from app.dependencies import Services, get_services
from app.models.schemas import ProcessTask

router = APIRouter(tags=["internal"])


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.post("/internal/tasks/process", status_code=204)
def process_task(task: ProcessTask, svc: Annotated[Services, Depends(get_services)]) -> None:
    """Cloud Tasks target. Runs the pipeline synchronously inside this request.

    TODO: verify the Cloud Tasks OIDC token (or deploy this route on a private service) so
    nobody else can trigger it. Set the Cloud Run timeout above the longest pipeline run.
    """
    svc.pipeline.run(task)
