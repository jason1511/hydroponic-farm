CREATE TABLE catalogue (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  content TEXT NOT NULL CHECK (json_valid(content)),
  revision INTEGER NOT NULL
);
