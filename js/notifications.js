import { seedFromFiles, get, set, KEYS } from './storage.js';
import { requireSession, getCurrentUser, clearSession } from './session.js';
import { initNotify, refreshBadge } from './notify.js';
import { initFanout } from './fanout.js';
await seedFromFiles();
requireSession();

const user = getCurrentUser();
const users = get(KEYS.USERS) || [];
let showUnreadOnly = false;

initNotify(user);
initFanout();

document.getElementById('logout-btn').addEventListener('click', () => {
  clearSession();
  window.location.href = 'index.html';
});

document.getElementById('tab-all').addEventListener('click', () => switchTab(false));
document.getElementById('tab-unread').addEventListener('click', () => switchTab(true));

function switchTab(unreadOnly) {
  showUnreadOnly = unreadOnly;
  document.getElementById('tab-all').classList.toggle('active', !unreadOnly);
  document.getElementById('tab-unread').classList.toggle('active', unreadOnly);
  render();
}

// Text for each notification type.
function labelFor(n) {
  const actor = users.find(u => u.id === n.actorId);
  const name = actor ? actor.name : 'Someone';
  if (n.type === 'like') return `${name} liked your post`;
  if (n.type === 'comment') return `${name} commented on your post`;
  if (n.type === 'follow') return `${name} started following you`;
  return `${name} did something`;
}

// Draw the list for the current tab.
// Change this user's stored notifications, then save.
function updateStored(change) {
  const all = get(KEYS.NOTIFICATIONS) || {};
  const list = all[user.id] || [];
  change(list);
  all[user.id] = list;
  set(KEYS.NOTIFICATIONS, all);
}

function markRead(id) {
  updateStored(list => {
    const n = list.find(x => x.id === id);
    if (n) n.read = true;
  });
}

function markAllRead() {
  updateStored(list => list.forEach(n => { n.read = true; }));
  render();
  refreshBadge();
}

// Draw the list for the current tab. Clicking a row marks it read.
function render() {
  const all = (get(KEYS.NOTIFICATIONS) || {})[user.id] || [];
  const shown = showUnreadOnly ? all.filter(n => !n.read) : all;

  const list = document.getElementById('notif-list');
  const empty = document.getElementById('notif-empty');
  list.innerHTML = '';

  if (shown.length === 0) {
    empty.textContent = showUnreadOnly
      ? 'No unread notifications.'
      : "No notifications yet. They'll show up here.";
    empty.hidden = false;
    return;
  }
  empty.hidden = true;

  shown.forEach(n => {
    const li = document.createElement('li');
    li.className = 'post-card notif-row' + (n.read ? '' : ' is-unread');
    li.tabIndex = 0;
    li.textContent = labelFor(n) + ' · ' + new Date(n.createdAt).toLocaleString();

    const open = () => {
      markRead(n.id);
      refreshBadge();
      if (n.postId) {
        window.location.href = `post.html?id=${n.postId}`;
      } else {
        render();
      }
    };
    li.addEventListener('click', open);
    li.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      }
    });

    list.appendChild(li);
  });
}
document.getElementById('mark-all-btn').addEventListener('click', markAllRead);
render();
