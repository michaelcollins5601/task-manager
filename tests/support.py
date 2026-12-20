from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import create_app


class AppTest(TestCase):
    def setUp(self):
        directory = self.enterContext(TemporaryDirectory())
        self.path = Path(directory) / "test.sqlite3"
        self.client = self.enterContext(self.open_app())

    def open_app(self):
        return TestClient(create_app(self.path), base_url="http://localhost")

    def add_item(self, name="משימה לדוגמה"):
        item_id = str(uuid4())
        response = self.client.put(
            f"/api/items/{item_id}", json={"name": name, "group_name": "בדיקה"}
        )
        self.assertEqual(response.status_code, 200)
        return item_id
