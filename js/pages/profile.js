// pages/profile.js
// Controller for profile.html. Shows one member's header and their posts.
// With no ?id= in the URL, shows the logged-in user's own profile.

import { seed, users, posts, follows } from '../storage.js';
import { requireUser } from '../session.js';
import { shell, avatar, esc } from '../components.js';
import { renderFeed } from '../feed.js';

// Load demo data first.
await seed();

const user = requireUser();

if (user) {
  shell('profile', 'Profile');

  const params = new URLSearchParams(location.search);
  const profileId = params.get('id') || user.id;
  const profileUser = users().find((u) => u.id === profileId) || user;
  const isOwnProfile = profileId === user.id;

  const postCount = posts().filter((p) => !p.hidden && p.authorId === profileId).length;
  const followingCount = (follows()[profileId] || []).length;

  const roleClass =
    profileUser.role === 'Moderator' ? 'moderator' : profileUser.role === 'Club Lead' ? 'lead' : '';

  document.getElementById('page-content').innerHTML = `<section class="profile-hero">
      ${avatar(profileUser, true)}
      <div>
        <h2>${esc(profileUser.name)}</h2>
        <span class="role-badge ${roleClass}">${esc(profileUser.role)}</span>
        <p>${esc(profileUser.description)}</p>
        <div class="stats">
          <span><strong>${postCount}</strong> posts</span>
          <span><strong data-following-count>${followingCount}</strong> following</span>
        </div>
      </div>
    </section>
    <div id="profile-feed"></div>`;

  renderFeed(document.getElementById('profile-feed'), { profileId });

  // Keep the following count up to date when you follow or unfollow someone.
  if (isOwnProfile) {
    document.addEventListener('fe:follow-change', () => {
      const countElement = document.querySelector('[data-following-count]');
      if (countElement) {
        countElement.textContent = (follows()[user.id] || []).length;
      }
    });
  }
}