"""Serves the built review UI from the same service as the API.

The UI is a single-page app: a page such as /documents/doc-123 has no file of its own.
So any path that isn't a real file gets index.html, and the UI's router shows the page.
"""

from pathlib import Path

from fastapi import FastAPI, HTTPException, status
from fastapi.responses import FileResponse

# Never answered with the UI, so a wrong API path gets a JSON 404 instead of a web page.
NOT_UI = ("api/", "internal/", "fake-gcs/")


def mount_frontend(app: FastAPI, dist: str) -> None:
    root = Path(dist).resolve() if dist else None
    if root is None or not (root / "index.html").is_file():
        return  # API only, e.g. local development, where Vite serves the UI
    index = root / "index.html"

    @app.get("/{path:path}", include_in_schema=False)
    def ui(path: str) -> FileResponse:
        if path == "api" or path.startswith(NOT_UI):
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
        file = (root / path).resolve()
        if path and file.is_relative_to(root) and file.is_file():
            # Vite puts a content hash in every file name under assets/, so they never change.
            cache = "public, max-age=31536000, immutable" if path.startswith("assets/") else "no-cache"
            return FileResponse(file, headers={"Cache-Control": cache})
        # index.html names the current build's asset files, so browsers must always re-check it.
        return FileResponse(index, headers={"Cache-Control": "no-cache"})
