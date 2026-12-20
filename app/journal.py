import sqlite3
from datetime import date
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, StrictInt

from .database import Database

router = APIRouter(prefix="/api/days")


class Entry(BaseModel):
    model_config = ConfigDict(extra="forbid")

    rating: StrictInt | None = Field(ge=1, le=5)
    item_ids: set[UUID]


@router.get("/{day}")
def read_day(day: date, db: Database) -> Entry:
    rows = db.execute(
        """
        SELECT rating, item_id FROM days LEFT JOIN day_items USING (day)
        WHERE day = ?
        """,
        (day.isoformat(),),
    ).fetchall()
    return Entry(
        rating=rows[0]["rating"] if rows else None,
        item_ids={row["item_id"] for row in rows if row["item_id"]},
    )


@router.put("/{day}")
def save_day(day: date, entry: Entry, db: Database) -> Entry:
    key = day.isoformat()
    try:
        with db:
            db.execute(
                """
                INSERT INTO days (day, rating) VALUES (?, ?)
                ON CONFLICT(day) DO UPDATE SET rating = excluded.rating
                """,
                (key, entry.rating),
            )
            db.execute("DELETE FROM day_items WHERE day = ?", (key,))
            db.executemany(
                "INSERT INTO day_items (day, item_id) VALUES (?, ?)",
                [(key, str(item_id)) for item_id in entry.item_ids],
            )
    except sqlite3.IntegrityError as exc:
        raise HTTPException(status_code=422, detail="Unknown item") from exc
    return entry
