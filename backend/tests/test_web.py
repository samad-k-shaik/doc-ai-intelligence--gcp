"""The built UI is served from the same service as the API."""

import pytest
from fastapi.testclient import TestClient

from app.main import create_app


@pytest.fixture
def dist(tmp_path):
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text("<!doctype html><div id=root></div>")
    (tmp_path / "assets" / "index-abc123.js").write_text("console.log('ui')")
    (tmp_path / "favicon.svg").write_text("<svg/>")
    return tmp_path


@pytest.fixture
def app_client(settings, dist):
    with TestClient(create_app(settings.model_copy(update={"frontend_dist": str(dist)}))) as c:
        yield c


def test_root_and_ui_pages_get_index_html(app_client):
    for path in ("/", "/documents", "/documents/doc-123", "/demo"):
        res = app_client.get(path)
        assert res.status_code == 200, path
        assert "id=root" in res.text, path
        assert res.headers["cache-control"] == "no-cache"


def test_static_files_are_served(app_client):
    res = app_client.get("/assets/index-abc123.js")
    assert res.status_code == 200 and "console.log" in res.text
    assert "immutable" in res.headers["cache-control"]
    assert app_client.get("/favicon.svg").text == "<svg/>"


def test_api_and_health_still_win(app_client):
    assert app_client.get("/api/documents").json() == []
    assert app_client.get("/health").json() == {"status": "ok"}
    assert app_client.get("/openapi.json").status_code == 200


def test_unknown_api_path_is_json_404_not_the_ui(app_client):
    for path in ("/api", "/api/nope", "/internal/nope", "/fake-gcs/nope"):
        res = app_client.get(path)
        assert res.status_code == 404, path
        assert res.json() == {"detail": "Not found"}, path


def test_files_outside_the_ui_folder_are_not_served(app_client, dist):
    (dist.parent / "secret.txt").write_text("secret")
    res = app_client.get("/%2e%2e/secret.txt")
    assert "secret" not in res.text


def test_without_a_built_ui_only_the_api_is_served(client):
    assert client.get("/documents").status_code == 404
    assert client.get("/api/documents").status_code == 200
