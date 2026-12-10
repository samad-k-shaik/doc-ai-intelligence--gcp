"""FastAPI entry point. Run locally with: uvicorn app.main:app --reload --port 8080

One service for the whole app:
    /api/...     the API the UI calls (docs/api-contract.md)
    /health      health check
    /internal/.. called by Cloud Tasks, not by people
    everything else: the built review UI (when FRONTEND_DIST is set, as in the Docker image)
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import documents, fake_gcs, internal
from app.config import Settings, get_settings
from app.dependencies import build_services
from app.web import mount_frontend

API_PREFIX = "/api"


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.services = build_services(settings)
        yield

    app = FastAPI(title="Doc AI Intelligence API", version="0.1.0", lifespan=lifespan)
    # The UI and API share one address, so browsers don't need CORS. It stays for running the
    # UI's dev server against an API somewhere else.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(internal.router)
    app.include_router(documents.router, prefix=API_PREFIX)
    if settings.gcp_mode == "fake":
        app.include_router(fake_gcs.router)
    # Last: it answers every path the routes above don't.
    mount_frontend(app, settings.frontend_dist)
    return app


app = create_app()
