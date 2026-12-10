from app.services.docai import FakeDocAiClient


def upload(client, pdf: bytes, name: str = "bundle.pdf"):
    return client.post("/api/documents", files={"file": (name, pdf, "application/pdf")})


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_upload_runs_pipeline_to_completed(client, sample_pdf):
    res = upload(client, sample_pdf)
    assert res.status_code == 201
    body = res.json()
    assert body["status"] == "uploaded" and "fileName" in body  # camelCase on the wire

    # TestClient runs background tasks before returning, so the pipeline has finished.
    detail = client.get(f"/api/documents/{body['id']}").json()
    assert detail["status"] == "completed"
    assert detail["pageCount"] == 3
    assert detail["documentTypes"] == ["Tax Invoice"]  # 3 consecutive pages of one type
    assert detail["subDocuments"][0]["pages"] == [1, 2, 3]
    assert detail["lowConfidenceCount"] == 0

    services = client.app.state.services
    assert services.bigquery.rows, "completed documents are written to BigQuery"


def test_rejects_non_pdf(client):
    assert upload(client, b"hello", "a.txt").status_code == 415


def test_low_confidence_retries_then_needs_review(client, sample_pdf, monkeypatch):
    original = FakeDocAiClient.extract

    def low(self, pdf, doc_type):
        result = original(self, pdf, doc_type)
        result["entities"][0]["confidence"] = 0.5
        return result

    monkeypatch.setattr(FakeDocAiClient, "extract", low)
    doc_id = upload(client, sample_pdf).json()["id"]
    detail = client.get(f"/api/documents/{doc_id}").json()
    assert detail["status"] == "needs_review"
    assert detail["attempts"] == 2  # first run + automatic retry
    assert detail["lowConfidenceCount"] == 1

    # Reviewer confirms the value, then approves.
    field_id = detail["subDocuments"][0]["fields"][0]["id"]
    current = detail["subDocuments"][0]["fields"][0]["value"]
    patched = client.patch(f"/api/documents/{doc_id}/fields/{field_id}", json={"value": current}).json()
    assert patched["lowConfidenceCount"] == 0
    assert patched["subDocuments"][0]["fields"][0]["corrected"] is True

    approved = client.post(f"/api/documents/{doc_id}/approve").json()
    assert approved["status"] == "completed" and approved["approvedAt"]
    assert client.post(f"/api/documents/{doc_id}/approve").status_code == 409


def test_list_filter(client, sample_pdf):
    upload(client, sample_pdf)
    assert len(client.get("/api/documents").json()) == 1
    assert client.get("/api/documents", params={"status": "needs_review"}).json() == []
