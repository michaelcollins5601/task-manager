"""One short-lived SQLite connection per request."""

import sqlite3
from collections.abc import Iterator
from contextlib import closing
from pathlib import Path
from typing import Annotated

from fastapi import Depends, Request

DEFAULT_DB = Path.home() / ".local" / "share" / "task-manager" / "tasks.sqlite3"


def initialize(path: Path) -> None:
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    path.touch(mode=0o600, exist_ok=True)
    with closing(sqlite3.connect(path)) as db:
        db.executescript(Path(__file__).with_name("schema.sql").read_text())


def connection(request: Request) -> Iterator[sqlite3.Connection]:
    # FastAPI can dispatch a synchronous dependency and its route on different
    # threads. Connections are never shared between requests.
    with closing(sqlite3.connect(request.app.state.db_path, check_same_thread=False)) as db:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        yield db


Database = Annotated[sqlite3.Connection, Depends(connection)]
