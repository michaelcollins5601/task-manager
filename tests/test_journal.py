from uuid import uuid4

from .support import AppTest

TODAY = "/api/days/2028-03-01"
YESTERDAY = "/api/days/2028-02-29"
EMPTY = {"rating": None, "item_ids": []}


class JournalTests(AppTest):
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
