"""Count pages and split a PDF into one PDF per page (diagram: PDF_1, PDF_2, PDF_3)."""

import io

from pypdf import PdfReader, PdfWriter


class InvalidPdfError(ValueError):
    pass


def count_pages(pdf_bytes: bytes) -> int:
    try:
        return len(PdfReader(io.BytesIO(pdf_bytes)).pages)
    except Exception as exc:  # pypdf raises several error types
        raise InvalidPdfError(f"Could not read PDF: {exc}") from exc


def split_pages(pdf_bytes: bytes) -> list[bytes]:
    """Return one single-page PDF per page, in order. Index i = original page i+1."""
    try:
        reader = PdfReader(io.BytesIO(pdf_bytes))
    except Exception as exc:
        raise InvalidPdfError(f"Could not read PDF: {exc}") from exc

    pages: list[bytes] = []
    for page in reader.pages:
        writer = PdfWriter()
        writer.add_page(page)
        buf = io.BytesIO()
        writer.write(buf)
        pages.append(buf.getvalue())
    return pages


def merge_pages(page_pdfs: list[bytes]) -> bytes:
    """Join single-page PDFs back into one (used to send a multi-page sub-document to the extractor)."""
    writer = PdfWriter()
    for data in page_pdfs:
        for page in PdfReader(io.BytesIO(data)).pages:
            writer.add_page(page)
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()
