const { DatabaseSync } = require("node:sqlite");
const path = require("path");

// Open (or create) the SQLite database file inside our project folder
const db = new DatabaseSync(path.join(__dirname, "notes.db"));

// Create tables for users, login sessions, and notes
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

// If notes.db came from Step 5/6 (before user accounts existed), add the user_id column safely
const noteColumns = db.prepare("PRAGMA table_info(notes)").all();
const hasUserId = noteColumns.some(function (col) {
  return col.name === "user_id";
});
if (!hasUserId) {
  db.exec("ALTER TABLE notes ADD COLUMN user_id INTEGER");
}

module.exports = db;
