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
    item_ids: list[UUID]
    note: str = Field(default="", max_length=4000)


class RecordedDay(Entry):
    archived: dict[UUID, str] = Field(default_factory=dict)


@router.get("/{day}", response_model_exclude_defaults=True)
def read_day(day: date, db: Database) -> RecordedDay:
    rows = db.execute(
        """
        SELECT rating, note, item_id, NULL AS name, 0 AS archived, day_items.rowid AS position
        FROM days LEFT JOIN day_items USING (day)
        WHERE day = ?
        UNION ALL
        SELECT rating, note, item_id, name, 1, journal_history.rowid
        FROM days JOIN journal_history USING (day)
        WHERE day = ?
        ORDER BY archived, position
        """,
        (day.isoformat(), day.isoformat()),
    ).fetchall()
    return RecordedDay(
        note=rows[0]["note"] if rows else "",
        rating=rows[0]["rating"] if rows else None,
        item_ids=[row["item_id"] for row in rows if row["item_id"]],
        archived={row["item_id"]: row["name"] for row in rows if row["name"]},
    )


@router.put("/{day}", response_model_exclude_defaults=True)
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
            if "note" in entry.model_fields_set:
                db.execute("UPDATE days SET note = ? WHERE day = ?", (entry.note, key))
            note = db.execute("SELECT note FROM days WHERE day = ?", (key,)).fetchone()["note"]
            # Recorded labels remain independent of edits to live activities.
            archived = [
                UUID(row["item_id"])
                for row in db.execute("SELECT item_id FROM journal_history WHERE day = ? ORDER BY rowid", (key,))
            ]
            # Each save replaces the full day in display order, newest first.
            live = [item for item in dict.fromkeys(entry.item_ids) if item not in archived]
            db.execute("DELETE FROM day_items WHERE day = ?", (key,))
            db.executemany(
                "INSERT INTO day_items (day, item_id) VALUES (?, ?)",
                [(key, str(item_id)) for item_id in live],
            )
    except sqlite3.IntegrityError as exc:
        raise HTTPException(status_code=422, detail="Unknown item") from exc
    return Entry(rating=entry.rating, item_ids=live + archived, note=note)
