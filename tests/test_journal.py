from uuid import uuid4

from .support import AppTest

TODAY = "/api/days/2028-03-01"
YESTERDAY = "/api/days/2028-02-29"
EMPTY = {"rating": None, "item_ids": []}


class JournalTests(AppTest):
    def test_each_day_remembers_selection_order_and_removes_duplicates(self):
        a, b, c = (self.add_item(name) for name in ("A", "B", "C"))
        today = {"rating": 3, "item_ids": [c, a, b]}
        previous = {"rating": None, "item_ids": [b, a]}
        self.client.put(YESTERDAY, json=previous)
        result = self.client.put(TODAY, json={**today, "item_ids": [c, a, c, b]})
        self.assertEqual(result.json(), today)
        with self.open_app() as reopened:
            self.assertEqual(reopened.get(TODAY).json(), today)
            self.assertEqual(reopened.get(YESTERDAY).json(), previous)
            self.assertEqual([item["id"] for item in reopened.get("/api/items").json()], [a, b, c])

    def test_delete_keeps_only_recorded_names_and_preserves_other_selections(self):
        removed = self.add_item("Activity")
        kept = self.add_item("Other")
        self.client.put(TODAY, json={"rating": 4, "item_ids": [removed, kept]})
        self.client.put(YESTERDAY, json={"rating": 2, "item_ids": [removed]})
        for _ in range(2):
            self.assertEqual(self.client.delete(f"/api/items/{removed}").status_code, 204)
        with self.open_app() as reopened:
            today = reopened.get(TODAY).json()
            self.assertCountEqual(today["item_ids"], [removed, kept])
            self.assertEqual(today["archived"], {removed: "Activity"})
            self.assertEqual(today["rating"], 4)
            yesterday = reopened.get(YESTERDAY).json()
            self.assertEqual(yesterday["item_ids"], [removed])
            self.assertEqual(yesterday["rating"], 2)
            self.assertEqual(yesterday["archived"], {removed: "Activity"})
            self.assertEqual(reopened.get("/api/days/2028-03-02").json(), EMPTY)

            # Rating changes and clearing the active selection leave the label intact.
            for selected in ([removed], []):
                response = reopened.put(TODAY, json={"rating": 5, "item_ids": selected})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(reopened.get(TODAY).json(), yesterday | {"rating": 5})
            self.assertEqual(reopened.get(YESTERDAY).json(), yesterday)

    def test_independent_dates_and_task_completion(self):
        self.assertEqual(self.client.get(TODAY).json(), EMPTY)
        item = self.add_item()
        self.client.put(TODAY, json={"rating": 3, "item_ids": [item, item]})
        self.assertFalse(self.client.get("/api/items").json()[0]["finished"])
        yesterday = {"rating": 1, "item_ids": []}
        self.client.put(YESTERDAY, json=yesterday)
        self.client.put(
            f"/api/items/{item}",
            json={"name": "Example", "group_name": "Tasks", "finished": True},
        )

        with self.open_app() as reopened:
            self.assertEqual(reopened.get(TODAY).json(), {"rating": 3, "item_ids": [item]})
            self.assertEqual(reopened.get(YESTERDAY).json(), yesterday)
            reopened.put(TODAY, json=EMPTY)
            self.assertEqual(reopened.get(TODAY).json(), EMPTY)
            self.assertEqual(reopened.get(YESTERDAY).json(), yesterday)

    def test_failed_write_rolls_back_rating_and_selections(self):
        original = {"rating": 2, "item_ids": [self.add_item()]}
        self.client.put(TODAY, json=original)
        invalid = {"rating": 5, "item_ids": [self.add_item(), str(uuid4())]}
        self.assertEqual(self.client.put(TODAY, json=invalid).status_code, 422)
        self.assertEqual(self.client.get(TODAY).json(), original)

    def test_invalid_dates_and_ratings(self):
        for rating in (0, 6, 2.5, True, "5"):
            response = self.client.put(TODAY, json=EMPTY | {"rating": rating})
            self.assertEqual(response.status_code, 422)
        self.assertEqual(self.client.get("/api/days/2029-02-29").status_code, 422)
        self.assertEqual(self.client.get(TODAY).json(), EMPTY)

    def test_notes_survive_reopening_and_are_isolated_by_day(self):
        item = self.add_item()
        data = {"rating": 3, "item_ids": [item], "note": "התקדמות\nNext step"}
        self.assertEqual(self.client.put(TODAY, json=data).json(), data)
        self.client.put(YESTERDAY, json=EMPTY | {"note": "Yesterday"})
        with self.open_app() as reopened:
            self.assertEqual(reopened.get(TODAY).json(), data)
            reopened.put(TODAY, json=EMPTY)
            self.assertEqual(reopened.get(TODAY).json()["note"], data["note"])
            reopened.put(TODAY, json=EMPTY | {"note": ""})
            self.assertEqual(reopened.get(TODAY).json(), EMPTY)
            self.assertEqual(reopened.get(YESTERDAY).json()["note"], "Yesterday")
