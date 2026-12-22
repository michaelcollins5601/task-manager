# Personal task manager

A Hebrew and English task list and daily journal for one person. The Python server and the database run on your computer. Daily use works offline.

## Run locally

Use Python 3.11 or later. From the project folder on macOS or Linux, install the dependencies once.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

Start the server with this command.

```sh
.venv/bin/python -m app
```

Open [the local app](http://127.0.0.1:8765/) in a modern browser. Keep the terminal running and press Ctrl+C to stop the server.

## Daily use

- Use the monitor, sun or moon beside the language button to choose the system appearance (default), light or dark mode. The browser remembers your choice.
- Switch languages with **EN** or **עב** at the top. The browser remembers the choice. Built-in categories have localized labels. Custom names and notes keep their original text.
- Use the pencil by a category heading to rename it. For an empty or completed category, select it in the add form to find the pencil.
- Drag a category heading or task name to reorder it. Drop a task on another group to move it. With the heading or name focused, use the up and down arrows to reorder within the list or group.
- Use the folder arrow on a task to move it to an existing or new category. The task keeps its note, completion state and journal history.
- Add a task with the button at the top or the plus sign beside a group. Press Enter to save.
- Click a name or note to edit it. Press Enter to save or Escape to cancel. Hover over a row to reveal an empty note.
- Write an optional daily note below the rating. Changes save automatically for the selected date.
- Select an activity in the journal to record it on the displayed date. Select it again to undo. Click the current star a second time to clear the rating.
- The last activity you mark moves to the front of the same group. Each day keeps its own order. Unmarked activities follow the task list.
- Use a row's circle to finish a task. Reopen it in the completed section. Its recorded days remain intact.
- Hover over a row or focus it with the keyboard to reveal the trash button. On touchscreens it is always visible. Confirming deletion permanently removes the task and its note. Previously recorded days keep a read-only copy of the activity name.
- The trash button beside a category heading removes the category and all its tasks, including completed ones, after confirmation. For categories with no active tasks, select the category in the add form and use the trash button beside the selection.
- Select the displayed journal date to open a calendar and jump to a day, or switch days with the arrows. On small screens, the calendar shortcut jumps directly to the journal.

## Personal data

A new installation includes six default categories and starts with no tasks or journal entries. The default SQLite file lives at `~/.local/share/task-manager/tasks.sqlite3`, outside the repository. Everything in it stays local. The app has no account, synchronization or automatic backup. For a manual backup, stop the server and copy the database to a private location. Keep it outside the repository.

The server listens only on the loopback interface. Use one active editing tab. Independent tabs can overwrite each other's edits. A failed save leaves the edit in the open tab. Retry before closing or refreshing.

Set `TASK_MANAGER_DB` to an alternate file path to experiment without touching the default database.

## Development

The FastAPI entry point is `app/main.py`. The database connection and schema are in `database.py` and `schema.sql`. Routes are split across `items.py`, `categories.py`, `ordering.py` and `journal.py`. The browser loads native JavaScript modules, CSS and locally bundled [Heebo](app/static/fonts/OFL.txt) fonts from `app/static/`. No frontend build step is required.

Run the API tests using temporary databases.

```sh
.venv/bin/python -m pip install -r requirements-dev.txt
.venv/bin/python -m unittest -v
```
