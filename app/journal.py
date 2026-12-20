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


class RecordedDay(Entry):
    archived: dict[UUID, str] = Field(default_factory=dict)


@router.get("/{day}", response_model_exclude_defaults=True)
def read_day(day: date, db: Database) -> RecordedDay:
    rows = db.execute(
        """
        SELECT rating, item_id, NULL AS name FROM days LEFT JOIN day_items USING (day)
        WHERE day = ?
        UNION ALL
        SELECT rating, item_id, name FROM days JOIN journal_history USING (day)
        WHERE day = ?
        """,
        (day.isoformat(), day.isoformat()),
    ).fetchall()
    return RecordedDay(
        rating=rows[0]["rating"] if rows else None,
        item_ids={row["item_id"] for row in rows if row["item_id"]},
        archived={row["item_id"]: row["name"] for row in rows if row["name"]},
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
            # Recorded labels remain independent of edits to live activities.
            archived = {
                UUID(row["item_id"])
                for row in db.execute("SELECT item_id FROM journal_history WHERE day = ?", (key,))
            }
            db.execute("DELETE FROM day_items WHERE day = ?", (key,))
            db.executemany(
                "INSERT INTO day_items (day, item_id) VALUES (?, ?)",
                [(key, str(item_id)) for item_id in entry.item_ids - archived],
            )
    except sqlite3.IntegrityError as exc:
        raise HTTPException(status_code=422, detail="Unknown item") from exc
    return Entry(rating=entry.rating, item_ids=entry.item_ids.union(archived))
