const authSection = document.getElementById("auth-section");
const appSection = document.getElementById("app-section");
const showLoginBtn = document.getElementById("show-login-btn");
const showSignupBtn = document.getElementById("show-signup-btn");
const authForm = document.getElementById("auth-form");
const usernameInput = document.getElementById("username-input");
const passwordInput = document.getElementById("password-input");
const authSubmitBtn = document.getElementById("auth-submit-btn");
const authError = document.getElementById("auth-error");

const currentUsername = document.getElementById("current-username");
const logoutBtn = document.getElementById("logout-btn");
const noteForm = document.getElementById("note-form");
const titleInput = document.getElementById("title-input");
const contentInput = document.getElementById("content-input");
const statusMessage = document.getElementById("status-message");
const notesList = document.getElementById("notes-list");

let authMode = "login"; // "login" or "signup"

// Switch between Login and Sign Up mode
function setAuthMode(mode) {
  authMode = mode;
  authError.textContent = "";
  if (mode === "login") {
    showLoginBtn.classList.add("active");
    showSignupBtn.classList.remove("active");
    authSubmitBtn.textContent = "Log In";
  } else {
    showSignupBtn.classList.add("active");
    showLoginBtn.classList.remove("active");
    authSubmitBtn.textContent = "Create Account";
  }
}

showLoginBtn.addEventListener("click", function () {
  setAuthMode("login");
});

showSignupBtn.addEventListener("click", function () {
  setAuthMode("signup");
});

// Toggle which section of the page is visible
function showLoggedInView(user) {
  authSection.classList.add("hidden");
  appSection.classList.remove("hidden");
  currentUsername.textContent = user.username;
  loadNotes();
}

function showLoggedOutView() {
  appSection.classList.add("hidden");
  authSection.classList.remove("hidden");
  currentUsername.textContent = "";
  notesList.innerHTML = "";
}

// Check on page load if the browser already has a valid session cookie
async function checkCurrentUser() {
  try {
    const response = await fetch("/auth/me");
    if (!response.ok) {
      showLoggedOutView();
      return;
    }
    const user = await response.json();
    showLoggedInView(user);
  } catch (error) {
    showLoggedOutView();
  }
}

// Handle Login or Sign Up form submit
authForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  authError.textContent = "";

  const endpoint = authMode === "login" ? "/auth/login" : "/auth/signup";

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: usernameInput.value.trim(),
        password: passwordInput.value
      })
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Authentication failed.");
    }

    authForm.reset();
    showLoggedInView(data);
  } catch (error) {
    authError.textContent = error.message;
  }
});

// Handle Log Out button
logoutBtn.addEventListener("click", async function () {
  await fetch("/auth/logout", { method: "POST" });
  showLoggedOutView();
});

// Fetch all notes for the logged-in user
async function loadNotes() {
  statusMessage.textContent = "";

  try {
    const response = await fetch("/notes");
    if (response.status === 401) {
      showLoggedOutView();
      return;
    }
    if (!response.ok) {
      throw new Error("Could not load notes.");
    }

    const notes = await response.json();
    renderNotes(notes);
  } catch (error) {
    statusMessage.textContent = error.message;
  }
}

// Build HTML cards for each note
function renderNotes(notes) {
  notesList.innerHTML = "";

  if (notes.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = "No notes yet. Add one above!";
    notesList.appendChild(empty);
    return;
  }

  notes.forEach(function (note) {
    const listItem = document.createElement("li");
    listItem.className = "note-card";

    const header = document.createElement("div");
    header.className = "note-header";

    const title = document.createElement("h3");
    title.textContent = note.title;

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-btn";
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", function () {
      deleteNote(note.id);
    });

    const content = document.createElement("p");
    content.textContent = note.content;

    header.appendChild(title);
    header.appendChild(deleteButton);
    listItem.appendChild(header);
    listItem.appendChild(content);
    notesList.appendChild(listItem);
  });
}

// Create a new note
noteForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  statusMessage.textContent = "";

  const title = titleInput.value.trim();
  const content = contentInput.value.trim();

  try {
    const response = await fetch("/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title, content: content })
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Could not save note.");
    }

    noteForm.reset();
    await loadNotes();
  } catch (error) {
    statusMessage.textContent = error.message;
  }
});

// Delete a note
async function deleteNote(id) {
  statusMessage.textContent = "";

  try {
    const response = await fetch("/notes/" + id, {
      method: "DELETE"
    });

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || "Could not delete note.");
    }

    await loadNotes();
  } catch (error) {
    statusMessage.textContent = error.message;
  }
}

// Check login status as soon as the page loads
checkCurrentUser();
