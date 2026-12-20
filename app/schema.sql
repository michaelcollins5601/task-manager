CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
    group_name TEXT NOT NULL CHECK (length(group_name) BETWEEN 1 AND 50),
    note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 300),
    finished INTEGER NOT NULL DEFAULT 0 CHECK (finished IN (0, 1))
);

CREATE TABLE IF NOT EXISTS days (
    day TEXT PRIMARY KEY NOT NULL,
    rating INTEGER CHECK (rating BETWEEN 1 AND 5)
);

CREATE TABLE IF NOT EXISTS day_items (
    day TEXT NOT NULL REFERENCES days(day) ON DELETE CASCADE,
    item_id TEXT NOT NULL REFERENCES items(id),
    PRIMARY KEY (day, item_id)
);

-- A deleted task leaves only its recorded label on the days it was selected.
CREATE TABLE IF NOT EXISTS journal_history (
    day TEXT NOT NULL REFERENCES days(day) ON DELETE CASCADE,
    item_id TEXT NOT NULL,
    name TEXT NOT NULL,
    PRIMARY KEY (day, item_id)
);

-- Both individual and category deletes preserve the same journal history.
CREATE TRIGGER IF NOT EXISTS record_activity_before_delete
BEFORE DELETE ON items
BEGIN
    INSERT INTO journal_history (day, item_id, name)
    SELECT day, item_id, OLD.name FROM day_items WHERE item_id = OLD.id;
    DELETE FROM day_items WHERE item_id = OLD.id;
END;

CREATE TABLE IF NOT EXISTS categories (
    name TEXT PRIMARY KEY NOT NULL CHECK (length(name) BETWEEN 1 AND 50)
);
