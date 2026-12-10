"""Run the pipeline outside the request (Cloud Run request timeouts).

inline:      FastAPI BackgroundTasks, for local dev.
cloud_tasks: enqueue an HTTP task that calls POST /internal/tasks/process with an OIDC token.
"""

import json
from collections.abc import Callable
from typing import Protocol

from fastapi import BackgroundTasks

from app.config import Settings
from app.models.schemas import ProcessTask

# The route Cloud Tasks calls. The OIDC token's audience is the full URL of this route.
TASK_PATH = "/internal/tasks/process"


def verify_task_token(token: str, audience: str) -> dict:
    """Check a Google-signed OIDC token and return its claims. Raises ValueError if it isn't valid."""
    from google.auth.transport import requests as gauth_requests
    from google.oauth2 import id_token

    return id_token.verify_oauth2_token(token, gauth_requests.Request(), audience=audience)


class TaskDispatcher(Protocol):
    def dispatch(self, task: ProcessTask, background: BackgroundTasks) -> None: ...


class InlineDispatcher:
    def __init__(self, runner: Callable[[ProcessTask], None]) -> None:
        self._runner = runner

    def dispatch(self, task: ProcessTask, background: BackgroundTasks) -> None:
        background.add_task(self._runner, task)


class CloudTasksDispatcher:
    def __init__(self, settings: Settings) -> None:
        from google.cloud import tasks_v2

        self._tasks_v2 = tasks_v2
        self._client = tasks_v2.CloudTasksClient()
        self._queue = self._client.queue_path(settings.gcp_project_id, settings.region, settings.cloud_tasks_queue)
        self._url = settings.service_url.rstrip("/") + TASK_PATH
        self._sa = settings.tasks_service_account

    def dispatch(self, task: ProcessTask, background: BackgroundTasks) -> None:
        http_request = {
            "http_method": self._tasks_v2.HttpMethod.POST,
            "url": self._url,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps(task.model_dump(by_alias=True)).encode(),
            "oidc_token": {"service_account_email": self._sa, "audience": self._url},
        }
        self._client.create_task(parent=self._queue, task={"http_request": http_request})
