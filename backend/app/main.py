"""FastAPI entry point. Run locally with: uvicorn app.main:app --reload --port 8080"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import documents, fake_gcs, internal
from app.config import Settings, get_settings
from app.dependencies import build_services


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.services = build_services(settings)
        yield

    app = FastAPI(title="Doc AI Intelligence API", version="0.1.0", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(internal.router)
    app.include_router(documents.router)
    if settings.gcp_mode == "fake":
        app.include_router(fake_gcs.router)
    return app


app = create_app()
