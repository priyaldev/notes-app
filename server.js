const crypto = require("crypto");
const express = require("express");
const path = require("path");
const bcrypt = require("bcryptjs");
const cookieParser = require("cookie-parser");
const db = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware: parse JSON bodies and browser cookies
app.use(express.json());
app.use(cookieParser());

// Middleware: log every incoming request
app.use(function (req, res, next) {
  console.log(req.method + " " + req.url);
  next();
});

// Serve static frontend files (HTML, CSS, JS) from the "public" folder
app.use(express.static(path.join(__dirname, "public")));

// Helper: create a random session token and store it in an HttpOnly cookie
function createSessionCookie(res, userId) {
  const token = crypto.randomBytes(32).toString("hex");
  db.prepare("INSERT INTO sessions (token, user_id) VALUES (?, ?)").run(token, userId);
  res.cookie("session_token", token, {
    httpOnly: true,
    sameSite: "lax"
  });
}

// Middleware: check that the visitor has a valid login session
function requireAuth(req, res, next) {
  const token = req.cookies.session_token;
  if (!token) {
    return res.status(401).json({ error: "Please log in first." });
  }

  const user = db
    .prepare(
      `SELECT users.id, users.username
       FROM sessions
       JOIN users ON sessions.user_id = users.id
       WHERE sessions.token = ?`
    )
    .get(token);

  if (!user) {
    return res.status(401).json({ error: "Session expired. Please log in again." });
  }

  req.user = user;
  next();
}

// --- Authentication Routes ---

// POST /auth/signup -> Create a new user account with a hashed password
app.post("/auth/signup", function (req, res) {
  const username = (req.body.username || "").trim();
  const password = req.body.password || "";

  if (username.length < 3) {
    return res.status(400).json({ error: "Username must be at least 3 characters." });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters." });
  }

  const passwordHash = bcrypt.hashSync(password, 10);

  try {
    const result = db
      .prepare("INSERT INTO users (username, password_hash) VALUES (?, ?)")
      .run(username, passwordHash);

    const userId = Number(result.lastInsertRowid);
    createSessionCookie(res, userId);
    res.status(201).json({ id: userId, username: username });
  } catch (error) {
    if (error.message && error.message.includes("UNIQUE")) {
      return res.status(409).json({ error: "That username is already taken." });
    }
    res.status(500).json({ error: "Could not create account." });
  }
});

// POST /auth/login -> Verify password and start a session
app.post("/auth/login", function (req, res) {
  const username = (req.body.username || "").trim();
  const password = req.body.password || "";

  const user = db
    .prepare("SELECT id, username, password_hash FROM users WHERE username = ?")
    .get(username);

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: "Invalid username or password." });
  }

  createSessionCookie(res, user.id);
  res.json({ id: user.id, username: user.username });
});

// POST /auth/logout -> Delete the session from SQLite and clear the cookie
app.post("/auth/logout", function (req, res) {
  const token = req.cookies.session_token;
  if (token) {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
  }
  res.clearCookie("session_token");
  res.json({ message: "Logged out." });
});

// GET /auth/me -> Return who is currently logged in
app.get("/auth/me", requireAuth, function (req, res) {
  res.json(req.user);
});

// --- Protected Notes Routes (requireAuth runs first) ---

// GET /notes -> Fetch only the logged-in user's notes
app.get("/notes", requireAuth, function (req, res) {
  const notes = db
    .prepare(
      "SELECT id, title, content, created_at FROM notes WHERE user_id = ? ORDER BY id DESC"
    )
    .all(req.user.id);
  res.json(notes);
});

// POST /notes -> Save a new note belonging to the logged-in user
app.post("/notes", requireAuth, function (req, res) {
  const title = req.body.title;
  const content = req.body.content;

  if (!title || !content || !title.trim() || !content.trim()) {
    return res.status(400).json({ error: "Title and content are required." });
  }

  const result = db
    .prepare("INSERT INTO notes (user_id, title, content) VALUES (?, ?, ?)")
    .run(req.user.id, title.trim(), content.trim());

  const newNote = db
    .prepare("SELECT id, title, content, created_at FROM notes WHERE id = ?")
    .get(result.lastInsertRowid);

  res.status(201).json(newNote);
});

// DELETE /notes/:id -> Delete a note only if it belongs to the logged-in user
app.delete("/notes/:id", requireAuth, function (req, res) {
  const id = Number(req.params.id);
  if (Number.isNaN(id)) {
    return res.status(400).json({ error: "Invalid note ID." });
  }

  const result = db
    .prepare("DELETE FROM notes WHERE id = ? AND user_id = ?")
    .run(id, req.user.id);

  if (result.changes === 0) {
    return res.status(404).json({ error: "Note not found." });
  }

  res.json({ message: "Note deleted.", id: id });
});

// Start the server and wait for requests
app.listen(PORT, function () {
  console.log("Server is running at http://localhost:" + PORT);
});
