import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

from . import categories, items, journal, ordering
from .database import DEFAULT_DB, initialize

STATIC = Path(__file__).with_name("static")


def create_app(db_path: Path = DEFAULT_DB) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        initialize(db_path)
        yield

    app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    app.state.db_path = db_path
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])
    app.include_router(categories.router)
    app.include_router(items.router)
    app.include_router(journal.router)
    app.include_router(ordering.router)
    app.mount("/static", StaticFiles(directory=STATIC), name="static")

    @app.get("/")
    def home():
        return FileResponse(STATIC / "index.html")

    return app


app = create_app(Path(os.getenv("TASK_MANAGER_DB", DEFAULT_DB)).expanduser())
