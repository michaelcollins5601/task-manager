from uuid import uuid4

from .support import AppTest


class ItemTests(AppTest):
    def test_delete_active_and_finished_tasks_is_retry_safe(self):
        active = self.add_item()
        finished = self.add_item()
        kept = self.add_item()
        self.client.put(
            f"/api/items/{finished}",
            json={"name": "Example", "group_name": "Test", "finished": True},
        )
        for item in (active, finished, finished):
            response = self.client.delete(f"/api/items/{item}")
            self.assertEqual(response.status_code, 204)
            self.assertEqual(response.content, b"")
        with self.open_app() as reopened:
            self.assertEqual([item["id"] for item in reopened.get("/api/items").json()], [kept])

    def test_empty_then_create_rename_finish_and_restore(self):
        self.assertEqual(self.client.get("/api/items").json(), [])
        item_id = self.add_item()
        second_id = self.add_item("דוגמה 2")
        data = {"name": " New שם ", "group_name": "דוגמה", "note": "עדכון", "finished": True}
        for _ in range(2):
            saved = self.client.put(f"/api/items/{item_id}", json=data)
            self.assertEqual(saved.status_code, 200)

        with self.open_app() as reopened:
            first, second = reopened.get("/api/items").json()
            self.assertEqual(first, {**data, "name": "New שם", "id": item_id})
            self.assertEqual(second["id"], second_id)
            data["finished"] = False
            reopened.put(f"/api/items/{item_id}", json=data)
            self.assertFalse(reopened.get("/api/items").json()[0]["finished"])

    def test_reject_invalid_edits(self):
        path = f"/api/items/{uuid4()}"
        valid = {"name": "Test", "group_name": "Example"}
        for invalid in ({"name": "  "}, {"group_name": ""}, {"note": "x" * 301}, {"finished": 1}):
            with self.subTest(fields=invalid.keys()):
                result = self.client.put(path, json=valid | invalid)
                self.assertEqual(result.status_code, 422)
        self.assertEqual(self.client.get("/api/items").json(), [])

    def test_host_and_file_boundaries(self):
        self.assertEqual(self.client.get("/api/items", headers={"host": "example.org"}).status_code, 400)
        self.assertEqual(self.client.get("/static/test.sqlite3").status_code, 404)

    def test_move_keeps_one_item_with_its_original_history(self):
        item_id = self.add_item()
        day = "/api/days/2028-03-02"
        entry = {"rating": 4, "item_ids": [item_id]}
        self.client.put(day, json=entry)
        task = {"name": "Task", "group_name": "A", "note": "Memo", "finished": True}
        for destination in ("A", "B", "A"):
            task["group_name"] = destination
            response = self.client.put(f"/api/items/{item_id}", json=task)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(self.client.get("/api/items").json(), [task | {"id": item_id}])
            self.assertEqual(self.client.get(day).json(), entry)
