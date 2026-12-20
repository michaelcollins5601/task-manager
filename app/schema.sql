CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
    group_name TEXT NOT NULL CHECK (length(group_name) BETWEEN 1 AND 50),
    note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 300),
    finished INTEGER NOT NULL DEFAULT 0 CHECK (finished IN (0, 1))
);
