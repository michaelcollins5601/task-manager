from uuid import UUID

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field, StrictBool

from .database import Database

router = APIRouter(prefix="/api/items")


class ItemData(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    name: str = Field(min_length=1, max_length=120)
    group_name: str = Field(min_length=1, max_length=50)
    note: str = Field(default="", max_length=300)
    finished: StrictBool = False


class Item(ItemData):
    id: UUID


@router.get("")
def list_items(db: Database) -> list[Item]:
    rows = db.execute(
        "SELECT id, name, group_name, note, finished FROM items "
        "ORDER BY position IS NULL, position, rowid"
    )
    return [Item(**{**row, "finished": bool(row["finished"])}) for row in rows]


@router.put("/{item_id}")
def save_item(item_id: UUID, item: ItemData, db: Database) -> Item:
    """A stable client-generated ID makes a retried creation safe."""
    with db:
        db.execute("INSERT OR IGNORE INTO categories (name) VALUES (?)", (item.group_name,))
        db.execute(
            """
            INSERT INTO items (id, name, group_name, note, finished) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                name = excluded.name, group_name = excluded.group_name,
                note = excluded.note, finished = excluded.finished
            """,
            (str(item_id), item.name, item.group_name, item.note, item.finished),
        )
    return Item(id=item_id, **item.model_dump())


@router.delete("/{item_id}", status_code=204)
def delete_item(item_id: UUID, db: Database) -> None:
    """Preserve recorded days and remove the task atomically, even on retry."""
    with db:
        db.execute("DELETE FROM items WHERE id = ?", (str(item_id),))
