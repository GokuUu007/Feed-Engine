// session.js
// Tracks which demo user is logged in.
// The session is stored in localStorage under fe_session as { userId }.

import { get, KEYS, users } from './storage.js';

// Returns the logged-in user object, or null if nobody is logged in.
export function currentUser() {
  const session = get(KEYS.session, null);
  const userId = session?.userId;

  return users().find((user) => user.id === userId) || null;
}

// Returns the logged-in user.
// If nobody is logged in, sends the browser to the login page.
// Callers should stop running their page code when this returns null.
export function requireUser() {
  const user = currentUser();

  if (!user) {
    location.href = 'login.html';
  }

  return user;
}

// Logs in the user with this ID and opens the feed.
// Does nothing if the ID is not in the user list.
export function login(userId) {
  const exists = users().some((user) => user.id === userId);
  if (!exists) return;

  localStorage.setItem(KEYS.session, JSON.stringify({ userId }));
  location.href = 'feed.html';
}

// Clears the session and opens the login page.
export function logout() {
  localStorage.removeItem(KEYS.session);
  location.href = 'login.html';
}

// Returns true if the user's role is Moderator.
export function isModerator(user) {
  return user?.role === 'Moderator';
}