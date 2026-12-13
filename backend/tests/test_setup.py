"""Checks for issue #16: project setup, settings, contract surface, CORS, fakes."""

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from tests.conftest import make_pdf

CONTRACT_ROUTES = {
    ("post", "/api/documents"),
    ("get", "/api/documents"),
    ("get", "/api/documents/{doc_id}"),
    ("get", "/api/documents/{doc_id}/pdf-url"),
    ("patch", "/api/documents/{doc_id}/fields/{field_id}"),
    ("post", "/api/documents/{doc_id}/reclassify"),
    ("post", "/api/documents/{doc_id}/reextract"),
    ("post", "/api/documents/{doc_id}/approve"),
    ("get", "/health"),
}


def upload(client, pdf: bytes, name: str = "bundle.pdf"):
    return client.post("/api/documents", files={"file": (name, pdf, "application/pdf")})


def test_openapi_lists_every_contract_endpoint(client):
    paths = client.get("/openapi.json").json()["paths"]
    found = {(method, path) for path, ops in paths.items() for method in ops}
    assert CONTRACT_ROUTES <= found
    assert client.get("/docs").status_code == 200


def test_settings_read_from_environment(monkeypatch):
    monkeypatch.setenv("GCP_MODE", "gcp")
    monkeypatch.setenv("CORS_ORIGINS", '["https://ui.example.com","http://localhost:5173"]')
    monkeypatch.setenv("CONFIDENCE_THRESHOLD", "0.9")
    s = Settings(_env_file=None)
    assert s.gcp_mode == "gcp"
    assert s.cors_origins == ["https://ui.example.com", "http://localhost:5173"]
    assert s.confidence_threshold == 0.9


def test_cors_allows_local_ui(client):
    res = client.options(
        "/api/documents",
        headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST"},
    )
    assert res.status_code == 200
    assert res.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_cors_rejects_unknown_origin(client):
    res = client.get("/health", headers={"Origin": "https://evil.example.com"})
    assert "access-control-allow-origin" not in res.headers


def test_detail_is_camel_case_and_matches_ui_types(client, sample_pdf):
    doc_id = upload(client, sample_pdf).json()["id"]
    detail = client.get(f"/api/documents/{doc_id}").json()
    assert set(detail) == {
        "id", "fileName", "sizeBytes", "pageCount", "status", "documentTypes", "overallConfidence",
        "lowConfidenceCount", "attempts", "error", "uploadedAt", "updatedAt", "approvedAt", "exportedAt",
        "subDocuments",
    }  # fmt: skip
    sub = detail["subDocuments"][0]
    assert set(sub) == {"id", "type", "label", "pages", "classifierConfidence", "confidence", "fields", "tables"}
    assert isinstance(sub["confidence"], float)
    field = sub["fields"][0]
    assert set(field) == {
        "id", "key", "label", "section", "value", "normalizedValue", "confidence", "page", "box",
        "corrected", "originalValue",
    }  # fmt: skip
    assert detail["uploadedAt"].endswith("Z") or detail["uploadedAt"].endswith("+00:00")


def test_ids_never_use_reserved_demo_prefix(client, sample_pdf):
    for _ in range(3):
        assert not upload(client, sample_pdf).json()["id"].startswith("demo-")


def test_upload_too_large_is_413(settings):
    small = settings.model_copy(update={"max_upload_mb": 0})
    with TestClient(create_app(small)) as c:
        res = upload(c, make_pdf(1))
    assert res.status_code == 413
    assert "detail" in res.json()


def test_unknown_document_is_404_with_detail(client):
    res = client.get("/api/documents/doc-missing")
    assert res.status_code == 404
    assert res.json() == {"detail": "Document not found"}


def test_list_is_newest_first(client, sample_pdf):
    first = upload(client, sample_pdf, "a.pdf").json()["id"]
    second = upload(client, sample_pdf, "b.pdf").json()["id"]
    assert [d["id"] for d in client.get("/api/documents").json()] == [second, first]


def test_pdf_url_is_served_locally_in_fake_mode(client, sample_pdf):
    doc_id = upload(client, sample_pdf).json()["id"]
    body = client.get(f"/api/documents/{doc_id}/pdf-url").json()
    assert set(body) == {"url", "expiresAt"}
    assert body["url"].startswith("/fake-gcs/")  # same address as the UI
    pdf = client.get(body["url"])
    assert pdf.status_code == 200
    assert pdf.headers["content-type"] == "application/pdf"
    assert pdf.content == sample_pdf


def test_fake_gcs_route_absent_in_gcp_mode(settings):
    app = create_app(settings.model_copy(update={"gcp_mode": "gcp"}))
    assert not any(getattr(r, "path", "").startswith("/fake-gcs") for r in app.routes)


def test_reclassify_and_reextract_return_new_status(client, sample_pdf):
    doc_id = upload(client, sample_pdf).json()["id"]
    res = client.post(f"/api/documents/{doc_id}/reclassify")
    assert res.status_code == 200 and res.json()["status"] == "classifying"
    res = client.post(f"/api/documents/{doc_id}/reextract")
    assert res.status_code == 200 and res.json()["status"] == "extracting"


def test_setup_script_grants_storage_on_buckets_only():
    """Issue #38: the service account gets Storage Object Admin on our buckets, not the whole project."""
    from pathlib import Path

    script = (Path(__file__).resolve().parents[2] / "infra" / "setup.sh").read_text()
    project_roles = script.split("gcloud projects add-iam-policy-binding")[0].rsplit("for role in", 1)[1]
    assert "roles/storage.objectAdmin" not in project_roles
    assert "gcloud storage buckets add-iam-policy-binding" in script
    for bucket in ('"$BUCKET"', '"$REVAL_BUCKET"'):
        assert bucket in script.split("gcloud storage buckets add-iam-policy-binding")[0].rsplit("for b in", 1)[1]
