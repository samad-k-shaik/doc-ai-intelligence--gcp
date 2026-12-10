"""Bugs found reviewing #31: duplicate BigQuery rows, and "completed" with no values."""

from app.services.docai import FakeDocAiClient
from tests.conftest import make_pdf


def upload(client, pdf: bytes):
    return client.post("/api/documents", files={"file": ("bundle.pdf", pdf, "application/pdf")}).json()["id"]


def bigquery_rows(client) -> list[dict]:
    return client.app.state.services.bigquery.rows


# --- Bug 1: Approve wrote values to BigQuery a second time ---------------------------------


def test_approving_an_unchanged_completed_document_does_not_write_again(client, sample_pdf):
    doc_id = upload(client, sample_pdf)
    detail = client.get(f"/api/documents/{doc_id}").json()
    assert detail["status"] == "completed" and detail["exportedAt"]
    written = len(bigquery_rows(client))

    assert client.post(f"/api/documents/{doc_id}/approve").status_code == 200
    assert len(bigquery_rows(client)) == written


def test_a_correction_after_completion_is_written_on_approve(client, sample_pdf):
    doc_id = upload(client, sample_pdf)
    written = len(bigquery_rows(client))
    field = client.get(f"/api/documents/{doc_id}").json()["subDocuments"][0]["fields"][0]

    patched = client.patch(f"/api/documents/{doc_id}/fields/{field['id']}", json={"value": "CORRECTED"}).json()
    assert patched["exportedAt"] is None  # BigQuery now has the old value

    client.post(f"/api/documents/{doc_id}/approve")
    rows = bigquery_rows(client)
    assert len(rows) == 2 * written  # a new set of rows, read through the extracted_fields_latest view
    assert any(r["field_id"] == field["id"] and r["value"] == "CORRECTED" for r in rows[written:])


def test_needs_review_document_is_written_once_on_approve(client, sample_pdf, monkeypatch):
    original = FakeDocAiClient.extract

    def low(self, pdf, doc_type):
        result = original(self, pdf, doc_type)
        result["entities"][0]["confidence"] = 0.5
        return result

    monkeypatch.setattr(FakeDocAiClient, "extract", low)
    doc_id = upload(client, sample_pdf)
    assert bigquery_rows(client) == []  # needs_review: nothing written yet

    client.post(f"/api/documents/{doc_id}/approve")
    assert len(bigquery_rows(client)) > 0


# --- Bug 2: Re-extract on a failed document marked it "completed" with no values ------------


def test_reextract_after_a_classifier_failure_classifies_first(client, sample_pdf, monkeypatch):
    def broken(self, pdf_bytes):
        raise RuntimeError("classifier processor not found")

    with monkeypatch.context() as m:
        m.setattr(FakeDocAiClient, "classify", broken)
        doc_id = upload(client, sample_pdf)
    failed = client.get(f"/api/documents/{doc_id}").json()
    assert failed["status"] == "failed" and failed["subDocuments"] == []

    client.post(f"/api/documents/{doc_id}/reextract")  # classifier works again now
    detail = client.get(f"/api/documents/{doc_id}").json()
    assert detail["status"] == "completed"
    assert detail["subDocuments"], "the pages were classified before extracting"


def test_reextract_while_the_classifier_still_fails_stays_failed(client, sample_pdf, monkeypatch):
    def broken(self, pdf_bytes):
        raise RuntimeError("classifier processor not found")

    monkeypatch.setattr(FakeDocAiClient, "classify", broken)
    doc_id = upload(client, sample_pdf)
    client.post(f"/api/documents/{doc_id}/reextract")
    detail = client.get(f"/api/documents/{doc_id}").json()
    assert detail["status"] == "failed"
    assert detail["error"] == "classifier processor not found"
    assert bigquery_rows(client) == []


def test_a_file_with_nothing_to_extract_fails_instead_of_completing(client):
    doc_id = upload(client, make_pdf(0))
    detail = client.get(f"/api/documents/{doc_id}").json()
    assert detail["status"] == "failed"
    assert "nothing to extract" in detail["error"]
    assert bigquery_rows(client) == []


# --- Found while fixing: a failed document could be approved and sent to BigQuery --------


def test_a_failed_document_cannot_be_approved(client):
    doc_id = upload(client, make_pdf(0))
    res = client.post(f"/api/documents/{doc_id}/approve")
    assert res.status_code == 409
    assert res.json() == {"detail": "A failed document cannot be approved"}
    assert bigquery_rows(client) == []
