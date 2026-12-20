from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from .database import Database

router = APIRouter(prefix="/api/categories")


class CategoryDeletion(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    item_ids: set[UUID]


@router.get("")
def list_categories(db: Database) -> list[str]:
    return [row["name"] for row in db.execute("SELECT name FROM categories ORDER BY rowid")]


@router.delete("", status_code=204)
def delete_category(request: CategoryDeletion, db: Database) -> None:
    """Only delete the set of tasks the user saw when confirming."""
    key = (request.name,)
    with db:
        db.execute("BEGIN IMMEDIATE")
        if not db.execute("SELECT 1 FROM categories WHERE name = ?", key).fetchone():
            return  # The original response may have been lost.
        rows = db.execute("SELECT id FROM items WHERE group_name = ?", key)
        if {UUID(row["id"]) for row in rows} != request.item_ids:
            raise HTTPException(status_code=409, detail="Category contents changed")
        db.execute("DELETE FROM items WHERE group_name = ?", key)
        db.execute("DELETE FROM categories WHERE name = ?", key)
