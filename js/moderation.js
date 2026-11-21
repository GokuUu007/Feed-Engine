import { seedFromFiles, get, set, KEYS } from './storage.js';
import { requireSession, getCurrentUser, clearSession } from './session.js';
import { initFanout } from './fanout.js';
import { initNotify } from './notify.js';

await seedFromFiles();
requireSession();

const user = getCurrentUser();
const users = get(KEYS.USERS) || [];

initFanout();
initNotify(user);

document.getElementById('logout-btn').addEventListener('click', () => {
  clearSession();
  window.location.href = 'index.html';
});

// Put a hidden post back into the feed.
function unhidePost(postId) {
  if (user.role !== 'moderator') return; // role check in code

  const posts = get(KEYS.POSTS) || [];
  const post = posts.find(p => p.id === postId);
  if (!post) return;

  post.hidden = false;
  post.hiddenReason = null;
  set(KEYS.POSTS, posts);
  render();
}

// Draw every hidden post with its reason and an Unhide button.
function render() {
  const list = document.getElementById('hidden-list');
  const empty = document.getElementById('hidden-empty');
  list.innerHTML = '';

  const hidden = (get(KEYS.POSTS) || []).filter(p => p.hidden);
  empty.hidden = hidden.length > 0;

  hidden.forEach(post => {
    const author = users.find(u => u.id === post.authorId);

    const article = document.createElement('article');
    article.className = 'post-card';

    const name = document.createElement('strong');
    name.textContent = author ? author.name : 'Unknown';

    const text = document.createElement('p');
    text.textContent = post.text;

    const reason = document.createElement('div');
    reason.className = 'counter';
    reason.textContent = `Reason: ${post.hiddenReason || 'Moderation action'}`;

    const btn = document.createElement('button');
    btn.className = 'btn btn-sm btn-outline-secondary';
    btn.textContent = 'Unhide';
    btn.addEventListener('click', () => unhidePost(post.id));

    article.append(name, text, reason, btn);

    const li = document.createElement('li');
    li.appendChild(article);
    list.appendChild(li);
  });
}

// Role check: only moderators see the list, everyone else sees the denied message.
if (user.role !== 'moderator') {
  document.getElementById('mod-denied').hidden = false;
} else {
  render();
}