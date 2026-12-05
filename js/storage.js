// storage.js
// The only file that reads or writes localStorage.
// Every value is stored as JSON text.

// The names of all localStorage keys the app uses.
export const KEYS = {
  session: 'fe_session',
  users: 'fe_users',
  posts: 'fe_posts',
  follows: 'fe_follows',
  notifications: 'fe_notifications',
  last: 'fe_last_event',
};

export const SCHEMA_VERSION = '5';

// Checks schema version and clears cached posts/events if outdated.
export function ensureSchema() {
  if (localStorage.getItem('fe_schema') !== SCHEMA_VERSION) {
    localStorage.removeItem(KEYS.posts);
    localStorage.removeItem(KEYS.follows);
    localStorage.removeItem(KEYS.notifications);
    localStorage.removeItem(KEYS.last);
    localStorage.removeItem(KEYS.users);
    localStorage.setItem('fe_schema', SCHEMA_VERSION);
  }
}

// Returns true only when value is an array of exactly 6 users
// and each user has non-empty text in id, name, role, and bio.
export function validUsers(value) {
  const requiredFields = ['id', 'name', 'role', 'bio'];

  return (
    Array.isArray(value) &&
    value.length === 6 &&
    value.every((user) =>
      Boolean(user) &&
      requiredFields.every(
        (field) => typeof user[field] === 'string' && user[field].trim().length > 0
      )
    )
  );
}

// Downloads a JSON file and returns its contents.
async function fetchJson(path) {
  const response = await fetch(path);
  return response.json();
}

// Loads demo data into localStorage, but only for keys that are missing.
export async function seed() {
  ensureSchema();
  const needsUsers = !validUsers(get(KEYS.users, null));
  const needsPosts = !localStorage.getItem(KEYS.posts);

  if (!needsUsers && !needsPosts) return;

  const [usersData, eventsData] = await Promise.all([
    needsUsers ? fetchJson('data/users.json') : null,
    needsPosts ? fetchJson('data/events.json') : null,
  ]);

  if (needsUsers && validUsers(usersData)) {
    localStorage.setItem(KEYS.users, JSON.stringify(usersData));
  }

  if (needsPosts) {
    localStorage.setItem(KEYS.posts, JSON.stringify(eventsData.posts));
    localStorage.setItem(KEYS.follows, JSON.stringify(eventsData.follows));
    localStorage.setItem(
      KEYS.notifications,
      JSON.stringify(eventsData.notifications || {})
    );
  }
}

// Reads a key and parses its JSON.
// Returns fallback if the key is missing or the JSON is corrupt.
export function get(key, fallback = []) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

// Saves a value as JSON and tells the rest of the page the data changed.
export function set(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent('fe:change', { detail: key }));
}

// Shortcuts for reading each main key.
export const users = () => get(KEYS.users, []);
export const posts = () => get(KEYS.posts, []);
export const follows = () => get(KEYS.follows, {});
export const notifications = () => get(KEYS.notifications, {});

// Removes all app data. Call seed() afterward to reload the demo data.
export function reset() {
  for (const key of Object.values(KEYS)) {
    localStorage.removeItem(key);
  }
}