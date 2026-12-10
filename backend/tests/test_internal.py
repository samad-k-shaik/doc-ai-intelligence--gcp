"""/internal/tasks/process only accepts Cloud Tasks: users can reach this service too."""

import pytest
from fastapi.testclient import TestClient

from app import dependencies
from app.api.routes import internal
from app.main import create_app

SA = "doc-ai-backend@project.iam.gserviceaccount.com"
URL = "https://doc-ai.example.run.app"
BODY = {"documentId": "doc-missing"}


class NoCloudTasks:
    """Stands in for the Cloud Tasks client, which needs GCP credentials to build."""

    def __init__(self, settings):
        pass


@pytest.fixture
def tasks_client(settings, monkeypatch):
    monkeypatch.setattr(dependencies, "CloudTasksDispatcher", NoCloudTasks)
    s = settings.model_copy(update={"task_mode": "cloud_tasks", "service_url": URL, "tasks_service_account": SA})
    with TestClient(create_app(s)) as c:
        yield c


def fake_verify(claims):
    def verify(token, audience):
        if token != "good":
            raise ValueError("bad signature")
        assert audience == URL + "/internal/tasks/process"
        return claims

    return verify


def test_route_is_off_when_the_pipeline_runs_in_process(client):
    assert client.post("/internal/tasks/process", json=BODY).status_code == 404


def test_missing_token_is_401(tasks_client):
    assert tasks_client.post("/internal/tasks/process", json=BODY).status_code == 401


def test_invalid_token_is_401(tasks_client, monkeypatch):
    monkeypatch.setattr(internal, "verify_task_token", fake_verify({}))
    res = tasks_client.post("/internal/tasks/process", json=BODY, headers={"Authorization": "Bearer forged"})
    assert res.status_code == 401


def test_token_from_another_account_is_403(tasks_client, monkeypatch):
    claims = {"email": "someone@example.com", "email_verified": True}
    monkeypatch.setattr(internal, "verify_task_token", fake_verify(claims))
    res = tasks_client.post("/internal/tasks/process", json=BODY, headers={"Authorization": "Bearer good"})
    assert res.status_code == 403


def test_cloud_tasks_token_runs_the_pipeline(tasks_client, monkeypatch):
    monkeypatch.setattr(internal, "verify_task_token", fake_verify({"email": SA, "email_verified": True}))
    res = tasks_client.post("/internal/tasks/process", json=BODY, headers={"Authorization": "Bearer good"})
    assert res.status_code == 204
