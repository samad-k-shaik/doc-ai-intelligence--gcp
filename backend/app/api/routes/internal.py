"""Endpoints called by GCP, not by the UI."""

from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, status

from app.dependencies import Services, get_services
from app.models.schemas import ProcessTask
from app.services.tasks import TASK_PATH, verify_task_token

router = APIRouter(tags=["internal"])
Svc = Annotated[Services, Depends(get_services)]


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


def require_cloud_tasks(svc: Svc, authorization: Annotated[str, Header()] = "") -> None:
    """Only Cloud Tasks may start the pipeline: anyone who can open the UI can also reach this route."""
    s = svc.settings
    if s.task_mode != "cloud_tasks":
        # Locally the pipeline runs inside the app, so nothing should call this route.
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    if not s.verify_task_token:
        return
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing bearer token")
    try:
        claims = verify_task_token(token, audience=s.service_url.rstrip("/") + TASK_PATH)
    except ValueError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid token") from exc
    if not claims.get("email_verified") or claims.get("email") != s.tasks_service_account:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Caller is not the Cloud Tasks service account")


@router.post(TASK_PATH, status_code=204, dependencies=[Depends(require_cloud_tasks)])
def process_task(task: ProcessTask, svc: Svc) -> None:
    """Cloud Tasks target. Runs the pipeline synchronously inside this request.

    Set the Cloud Run timeout above the longest pipeline run.
    """
    svc.pipeline.run(task)
