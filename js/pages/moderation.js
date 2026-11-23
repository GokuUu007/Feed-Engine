// pages/moderation.js
// Controller for moderation.html. Lists hidden posts with their reasons.
// Only moderators may view this page.

import { seed, posts } from '../storage.js';
import { requireUser, isModerator } from '../session.js';
import { shell, postCard, bindPostActions, esc } from '../components.js';

// Load demo data first.
await seed();

const user = requireUser();

if (user && !isModerator(user)) {
  // Logged in as a member: send them to the access denied page.
  location.replace('denied.html');
} else if (user) {
  shell('', 'Moderation');

  const root = document.getElementById('page-content');
  const hiddenPosts = posts().filter((post) => post.hidden);

  if (hiddenPosts.length) {
    root.innerHTML = hiddenPosts
      .map(
        (post) => `<div class="post-card">
          ${postCard(post)}
          <div class="moderation-reason">Hidden by moderator · ${esc(post.hiddenReason)}</div>
        </div>`
      )
      .join('');
  } else {
    root.innerHTML = '<div class="empty-state">No hidden posts.</div>';
  }

  bindPostActions(root);
}