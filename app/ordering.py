"""Persist a drag as a single change, including a move between categories."""

from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict

from .database import Database

router = APIRouter()


class Move(BaseModel):
    id: UUID
    group_name: str


class ListOrder(BaseModel):
    model_config = ConfigDict(extra="forbid")

    categories: list[str]
    item_ids: list[UUID]
    move: Move | None = None


@router.put("/api/order", status_code=204)
def save_order(order: ListOrder, db: Database) -> None:
    ids = list(map(str, order.item_ids))
    with db:
        db.execute("BEGIN IMMEDIATE")
        names = {row["name"] for row in db.execute("SELECT name FROM categories")}
        tasks = {row["id"] for row in db.execute("SELECT id FROM items")}
        if len(order.categories) != len(names) or len(ids) != len(tasks) or (
            set(order.categories) != names or set(ids) != tasks
        ):
            raise HTTPException(409, "The list changed")
        if order.move:
            if str(order.move.id) not in tasks or order.move.group_name not in names:
                raise HTTPException(422, "Invalid destination or task")
            db.execute(
                "UPDATE items SET group_name = ? WHERE id = ?",
                (order.move.group_name, str(order.move.id)),
            )
        db.executemany(
            "UPDATE categories SET position = ? WHERE name = ?", enumerate(order.categories)
        )
        db.executemany("UPDATE items SET position = ? WHERE id = ?", enumerate(ids))
