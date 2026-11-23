// pages/notifications.js
// Controller for notifications.html. Lists notifications with All and Unread
// tabs, marks them read, and opens the related post when one is clicked.

import { seed, notifications, KEYS, set } from '../storage.js';
import { requireUser } from '../session.js';
import { shell, esc, ago } from '../components.js';

// Load demo data first.
await seed();

const user = requireUser();

if (user) {
  shell('notifications', 'Notifications');

  const root = document.getElementById('page-content');
  let activeTab = 'all';

  // Returns all notifications for the logged-in user.
  function myNotifications() {
    return notifications()[user.id] || [];
  }

  // Saves the list of notifications for the logged-in user.
  function saveMine(updated) {
    const everyone = notifications();
    everyone[user.id] = updated;
    set(KEYS.notifications, everyone);
  }

  // Draws the tabs, the list, and the empty messages.
  function draw() {
    const mine = myNotifications();
    const unread = mine.filter((n) => !n.read);
    const shown = activeTab === 'all' ? mine : unread;

    const unreadLabel = unread.length ? ` (${unread.length})` : '';

    root.innerHTML = `<div class="tabs">
        <button type="button" class="tab-button ${activeTab === 'all' ? 'active' : ''}" data-tab="all">All</button>
        <button type="button" class="tab-button ${activeTab === 'unread' ? 'active' : ''}" data-tab="unread">Unread${unreadLabel}</button>
        <button type="button" class="tab-button" id="mark-read" style="margin-left:auto">Mark all as read</button>
      </div>
      <div class="notification-list" id="notice-list"></div>`;

    const list = root.querySelector('#notice-list');

    if (shown.length) {
      list.innerHTML = shown
        .map(
          (n) => `<button type="button" class="notification-item ${n.read ? '' : 'unread'}" data-id="${esc(n.id)}">
            <span class="avatar">${esc(n.text.charAt(0))}</span>
            <span class="notification-copy">${esc(n.text)}<span class="notification-time">${ago(n.at)}</span></span>
            ${n.read ? '' : '<span class="unread-count">•</span>'}
          </button>`
        )
        .join('');
    } else {
      const message =
        activeTab === 'unread' && mine.length
          ? 'No unread notifications'
          : 'No notifications yet. They’ll show up here.';
      list.innerHTML = `<div class="empty-state">${message}</div>`;
    }

    root.querySelectorAll('[data-tab]').forEach((button) => {
      button.onclick = () => {
        activeTab = button.dataset.tab;
        draw();
      };
    });

    root.querySelector('#mark-read').onclick = () => {
      saveMine(mine.map((n) => ({ ...n, read: true })));
      draw();
    };

    list.querySelectorAll('[data-id]').forEach((button) => {
      button.onclick = () => {
        const notification = mine.find((n) => n.id === button.dataset.id);
        if (!notification) return;

        saveMine(
          mine.map((n) => (n.id === notification.id ? { ...n, read: true } : n))
        );

        const postPart = `post.html?id=${encodeURIComponent(notification.postId || '')}`;
        const commentPart = notification.commentId
          ? `&comment=${encodeURIComponent(notification.commentId)}`
          : '';
        location.href = postPart + commentPart;
      };
    });
  }

  draw();

  // A new notification redraws the list.
  window.addEventListener('fe:notification', draw);
}