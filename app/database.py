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
    with closing(sqlite3.connect(path)) as db, db:
        db.executescript(Path(__file__).with_name("schema.sql").read_text())
        db.execute("BEGIN IMMEDIATE")
        # Seed once, including existing custom groups. Deleted defaults must
        # stay deleted even when the user removes every category.
        if db.execute("PRAGMA user_version").fetchone()[0] == 0:
            defaults = ("אישי", "עבודה", "לימודים ותרגול", "יצירה וספרות", "ספורט וכושר", "נגינה")
            db.executemany(
                "INSERT OR IGNORE INTO categories (name) VALUES (?)",
                [(name,) for name in defaults],
            )
            db.execute("INSERT OR IGNORE INTO categories (name) SELECT group_name FROM items")
            db.execute("PRAGMA user_version = 1")
        if db.execute("PRAGMA user_version").fetchone()[0] < 2:
            db.execute("ALTER TABLE days ADD COLUMN note TEXT NOT NULL DEFAULT ''")
            db.execute("PRAGMA user_version = 2")
        if db.execute("PRAGMA user_version").fetchone()[0] < 3:
            db.execute("ALTER TABLE items ADD COLUMN position INTEGER")
            db.execute("ALTER TABLE categories ADD COLUMN position INTEGER")
            # The previous UI ordered groups by their first visible task.
            db.execute("""
                UPDATE categories SET position = (
                    SELECT min(items.rowid) FROM items
                    WHERE items.group_name = categories.name AND finished = 0
                )
            """)
            db.execute("PRAGMA user_version = 3")


def connection(request: Request) -> Iterator[sqlite3.Connection]:
    # FastAPI can dispatch a synchronous dependency and its route on different
    # threads. Connections are never shared between requests.
    with closing(sqlite3.connect(request.app.state.db_path, check_same_thread=False)) as db:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        yield db


Database = Annotated[sqlite3.Connection, Depends(connection)]
