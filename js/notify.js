import { get, KEYS } from './storage.js';

let currentUserId = null;
const seen = new Set(); // notification IDs we've already shown as toasts

// Call once per page with the logged-in user.
export function initNotify(user) {
  currentUserId = user.id;
  // Mark everything that already exists as seen, so loading a page doesn't flood toasts.
  getMine().forEach(n => seen.add(n.id));
  updateBadge();

  // Other tabs write to storage; this event tells us when it changes.
  window.addEventListener('storage', e => {
    if (e.key === KEYS.NOTIFICATIONS) refresh();
  });
}

// Notifications for the logged-in user only.
function getMine() {
  const all = get(KEYS.NOTIFICATIONS) || {};
  return all[currentUserId] || [];
}

// Show a toast for each new unread notification, then update the badge.
function refresh() {
  const fresh = getMine().filter(n => !n.read && !seen.has(n.id));
  fresh.forEach(n => {
    seen.add(n.id);
    showToast(n);
  });
  updateBadge();
}

function updateBadge() {
  const unread = getMine().filter(n => !n.read).length;
  const badge = document.getElementById('bell-badge');
  const bell = document.getElementById('bell-btn');
  badge.textContent = unread;
  badge.hidden = unread === 0;
  bell.setAttribute('aria-label', `Notifications, ${unread} unread`);
}

// Build the sentence from the type and the actor's name.
function labelFor(n) {
  const actor = (get(KEYS.USERS) || []).find(u => u.id === n.actorId);
  const name = actor ? actor.name : 'Someone';
  if (n.type === 'like') return `${name} liked your post`;
  if (n.type === 'comment') return `${name} commented on your post`;
  if (n.type === 'follow') return `${name} started following you`;
  return `${name} did something`;
}

function showToast(n) {
  const container = document.getElementById('toast-container');
  const div = document.createElement('div');
  div.className = 'toast-item';
  div.textContent = labelFor(n);
  container.appendChild(div);

  // Keep at most 3 toasts on screen.
  while (container.children.length > 3) container.firstElementChild.remove();

  setTimeout(() => div.remove(), 5000);
}
// Let other pages ask the badge to recalculate after a change.
export function refreshBadge() {
  updateBadge();
}