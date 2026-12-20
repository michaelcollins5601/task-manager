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
    rows = db.execute("SELECT name FROM categories ORDER BY position IS NULL, position, rowid")
    return [row["name"] for row in rows]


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


class CategoryRename(BaseModel):
    model_config = {"str_strip_whitespace": True, "extra": "forbid"}

    name: str = Field(min_length=1, max_length=50)
    new_name: str = Field(min_length=1, max_length=50)


@router.patch("", status_code=204)
def rename_category(request: CategoryRename, db: Database) -> None:
    """Rename the category and all of its tasks in one transaction."""
    old, new = request.name, request.new_name
    with db:
        db.execute("BEGIN IMMEDIATE")
        if not db.execute("SELECT 1 FROM categories WHERE name = ?", (old,)).fetchone():
            raise HTTPException(status_code=404, detail="Category not found")
        if old == new:
            return
        if db.execute("SELECT 1 FROM categories WHERE name = ?", (new,)).fetchone():
            raise HTTPException(status_code=409, detail="Category already exists")
        db.execute("UPDATE categories SET name = ? WHERE name = ?", (new, old))
        db.execute("UPDATE items SET group_name = ? WHERE group_name = ?", (new, old))
