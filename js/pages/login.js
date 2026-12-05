// pages/login.js
// Controller for login.html. Shows the demo users and logs one in.

import { seed, users, reset, validUsers, set, KEYS } from '../storage.js';
import { login } from '../session.js';
import { esc, avatar } from '../components.js';

// Make sure demo users and posts exist before drawing the cards.
await seed();

const grid = document.getElementById('user-grid');
const resetButton = document.getElementById('reset-data');

// Draws one clickable card per user. Clicking a card logs that user in.
function renderUsers() {
  grid.innerHTML = users()
    .map((user) => {
      const roleClass =
        user.role === 'Moderator' ? 'moderator' : user.role === 'Club Lead' ? 'lead' : '';

      return `<button class="user-card" type="button" data-user="${esc(user.id)}">${avatar(user)}<span class="user-info"><span class="user-name">${esc(user.name)}</span><br><span class="user-bio">${esc(user.bio)}</span><br><span class="role-badge ${roleClass}">${esc(user.role)}</span></span><span aria-hidden="true">→</span></button>`;
    })
    .join('');

  grid.querySelectorAll('[data-user]').forEach((button) => {
    button.onclick = () => login(button.dataset.user);
  });
}

renderUsers();

// Erases all demo data after confirmation, then loads the original seed again.
resetButton.onclick = async () => {
  if (!confirm('Reset all demo data to the original seed?')) return;

  try {
    const [usersRes, eventsRes] = await Promise.all([
      fetch('data/users.json'),
      fetch('data/events.json'),
    ]);

    if (!usersRes.ok || !eventsRes.ok) {
      throw new Error('Failed to fetch seed data');
    }

    const [usersData, eventsData] = await Promise.all([
      usersRes.json(),
      eventsRes.json(),
    ]);

    const hasValidEvents =
      Boolean(eventsData) &&
      Array.isArray(eventsData.posts) &&
      Boolean(eventsData.follows) &&
      typeof eventsData.follows === 'object';

    if (!validUsers(usersData) || !hasValidEvents) {
      throw new Error('Invalid seed data');
    }

    reset();
    set(KEYS.users, usersData);
    set(KEYS.posts, eventsData.posts);
    set(KEYS.follows, eventsData.follows);
    set(KEYS.notifications, eventsData.notifications || {});
    renderUsers();
  } catch {
    alert('Could not reset demo data. Check that the site is running on a local server.');
  }
};