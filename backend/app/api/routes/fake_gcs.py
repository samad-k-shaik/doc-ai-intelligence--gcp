"""Serves objects from FakeStorage so the UI can open PDFs locally. Only mounted when GCP_MODE=fake."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.dependencies import Services, get_services
from app.services.storage import FakeStorage

router = APIRouter(prefix="/fake-gcs", tags=["local only"], include_in_schema=False)


@router.get("/{bucket}/{path:path}")
def get_object(bucket: str, path: str, svc: Annotated[Services, Depends(get_services)]) -> Response:
    if not isinstance(svc.storage, FakeStorage):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    try:
        data = svc.storage.download(bucket, path)
    except KeyError as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Object not found") from exc
    media_type = "application/pdf" if path.endswith(".pdf") else "application/octet-stream"
    return Response(data, media_type=media_type)
