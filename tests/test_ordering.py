import sqlite3
from contextlib import closing

from .support import AppTest


class OrderTests(AppTest):
    def test_reorder_and_move_survive_restart_and_preserve_journal(self):
        a, b, c = [self.add_item(name) for name in "ABC"]
        categories = self.client.get("/api/categories").json()[::-1]
        day = "/api/days/2030-01-01"
        entry = {"note": "Test", "item_ids": [a, c], "rating": 4}
        self.client.put(day, json=entry)
        order = {"categories": categories, "item_ids": [c, b, a],
                 "move": {"id": b, "group_name": categories[-1]}}
        for _ in range(2):
            self.assertEqual(self.client.put("/api/order", json=order).status_code, 204)
        d = self.add_item("D")
        with self.open_app() as client:
            self.assertEqual(client.get("/api/categories").json(), categories)
            tasks = client.get("/api/items").json()
            self.assertEqual([t["id"] for t in tasks], [c, b, a, d])
            self.assertEqual(tasks[1]["group_name"], categories[-1])
            self.assertEqual(client.get(day).json(), entry)

    def test_reject_partial_or_invalid_order(self):
        a, b = self.add_item("A"), self.add_item("B")
        categories = self.client.get("/api/categories").json()
        order = {"categories": categories[::-1], "item_ids": [b, a]}
        for change, status in [
            ({"item_ids": [a]}, 409), ({"item_ids": [b, b]}, 409),
            ({"categories": []}, 409), ({"move": {"id": b, "group_name": "missing"}}, 422),
        ]:
            self.assertEqual(self.client.put("/api/order", json=order | change).status_code, status)
        self.assertEqual(self.client.get("/api/categories").json(), categories)
        self.assertEqual([i["id"] for i in self.client.get("/api/items").json()], [a, b])

    def test_upgrade_preserves_visible_group_order(self):
        a, b, c = [self.add_item(name) for name in "ABC"]
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("UPDATE items SET finished = 1 WHERE id = ?", (a,))
            db.execute("UPDATE items SET group_name = 'אישי' WHERE id = ?", (c,))
            db.execute("ALTER TABLE categories DROP COLUMN position")
            db.execute("ALTER TABLE items DROP COLUMN position")
            db.execute("PRAGMA user_version = 2")
        with self.open_app() as client:
            self.assertEqual(client.get("/api/categories").json()[:2], ["בדיקה", "אישי"])
            self.assertEqual([i["id"] for i in client.get("/api/items").json()], [a, b, c])
