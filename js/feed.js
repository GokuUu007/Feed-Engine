import { seedFromFiles, get, set, KEYS } from './storage.js';
import { requireSession, getCurrentUser, clearSession } from './session.js';
import { publish } from './eventBus.js';
import { initFanout } from './fanout.js';
import { initNotify } from './notify.js';
import { startSimulator, stopSimulator, setPaused } from './simulator.js';
import { makeAvatar, timeAgo } from './ui.js';
import { applyTheme, toggleTheme, updateThemeButton } from './ui.js';

const PAGE_SIZE = 10;
let shownCount = 0;

await seedFromFiles();
requireSession();

const user = getCurrentUser();
applyTheme();
document.getElementById('theme-btn').addEventListener('click', toggleTheme);
updateThemeButton();
const users = get(KEYS.USERS) || [];

initFanout();
initNotify(user);

document.getElementById('greeting').textContent = `Hello, ${user.name}`;
if (user.role === 'moderator') {
  document.getElementById('mod-link').hidden = false;
}

document.getElementById('logout-btn').addEventListener('click', () => {
  clearSession();
  window.location.href = 'index.html';
});

document.getElementById('bell-btn').addEventListener('click', () => {
  window.location.href = 'notifications.html';
});

// Composer
const textarea = document.getElementById('composer-text');
const counter = document.getElementById('char-counter');
const postBtn = document.getElementById('post-btn');

textarea.addEventListener('input', () => {
  const len = textarea.value.length;
  counter.textContent = `${len} / 280`;
  postBtn.disabled = len === 0;
});

postBtn.addEventListener('click', () => {
  const text = textarea.value.trim();
  if (!text) return;

  const posts = get(KEYS.POSTS) || [];
  posts.unshift({
    id: 'p_' + Date.now(),
    authorId: user.id,
    text,
    createdAt: new Date().toISOString(),
    likes: [],
    comments: [],
    hidden: false,
    hiddenReason: null
  });
  set(KEYS.POSTS, posts);

  textarea.value = '';
  counter.textContent = '0 / 280';
  postBtn.disabled = true;
  renderFeed();
});

// Draw the next page of posts (or the first page when reset is true).
function renderFeed(reset = true) {
  const list = document.getElementById('post-list');
  if (reset) {
    list.innerHTML = '';
    shownCount = 0;
  }

  const posts = (get(KEYS.POSTS) || [])
    .filter(p => !p.hidden)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const batch = posts.slice(shownCount, shownCount + PAGE_SIZE);
  batch.forEach(post => list.appendChild(buildCard(post)));
  shownCount += batch.length;

  document.getElementById('load-more-btn').style.display =
    shownCount < posts.length ? 'inline-block' : 'none';
}

// Build one post card: header, text, actions, comments, reply box.
function buildCard(post) {
  const author = users.find(u => u.id === post.authorId);
  const liked = post.likes.includes(user.id);

  const article = document.createElement('article');
  article.className = 'post-card';

  // Header: avatar, name, and timestamp.
  const header = document.createElement('div');
  header.className = 'post-header';

  const meta = document.createElement('div');
  const name = document.createElement('span');
  name.className = 'post-author';
  name.textContent = author ? author.name : 'Unknown';
  const time = document.createElement('div');
  time.className = 'post-time';
  time.textContent = timeAgo(post.createdAt);
  meta.append(name, time);

  header.append(makeAvatar(author), meta);

  // Text.
  const text = document.createElement('p');
  text.className = 'post-text';
  text.textContent = post.text;

  // Action row.
  const actions = document.createElement('div');
  actions.className = 'post-actions';

  const likeBtn = document.createElement('button');
  likeBtn.className = `btn btn-sm like-btn ${liked ? 'is-liked' : ''}`;
  likeBtn.setAttribute('aria-pressed', String(liked));
  likeBtn.textContent = `♥ ${post.likes.length}`;
  likeBtn.addEventListener('click', () => toggleLike(post.id));

  const commentLink = document.createElement('a');
  commentLink.className = 'btn btn-sm btn-outline-secondary';
  commentLink.href = `post.html?id=${post.id}`;
  commentLink.textContent = `💬 ${post.comments.length}`;

  actions.append(likeBtn, commentLink);

  if (post.authorId === user.id) {
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn btn-sm btn-outline-danger delete-btn';
    deleteBtn.textContent = 'Delete';
    deleteBtn.addEventListener('click', () => deletePost(post.id));
    actions.appendChild(deleteBtn);
  }

  if (user.role === 'moderator' && post.authorId !== user.id) {
    const hideBtn = document.createElement('button');
    hideBtn.className = 'btn btn-sm btn-outline-danger';
    hideBtn.textContent = 'Hide';
    hideBtn.addEventListener('click', () => hidePost(post.id));
    actions.appendChild(hideBtn);
  }

  // Comments.
  const commentList = document.createElement('ul');
  commentList.className = 'comment-list';
  post.comments.forEach(c => {
    const commenter = users.find(u => u.id === c.authorId);
    const row = document.createElement('li');
    row.textContent = `${commenter ? commenter.name : 'Unknown'}: ${c.text}`;
    commentList.appendChild(row);
  });

  // Reply box.
  const form = document.createElement('form');
  form.className = 'comment-form';
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'form-control form-control-sm';
  input.placeholder = 'Write a comment';
  input.maxLength = 280;
  input.setAttribute('aria-label', `Comment on post by ${author ? author.name : 'Unknown'}`);
  const send = document.createElement('button');
  send.type = 'submit';
  send.className = 'btn btn-sm btn-accent';
  send.textContent = 'Reply';
  form.append(input, send);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    addComment(post.id, input.value);
  });

  article.append(header, text, actions, commentList, form);

  const li = document.createElement('li');
  li.appendChild(article);
  return li;
}

// Add or remove the current user's like, then redraw.
function toggleLike(postId) {
  const posts = get(KEYS.POSTS) || [];
  const post = posts.find(p => p.id === postId);
  if (!post) return;

  if (post.likes.includes(user.id)) {
    post.likes = post.likes.filter(id => id !== user.id);
  } else {
    post.likes.push(user.id);
    publish({ type: 'like', actorId: user.id, postId, postAuthorId: post.authorId });
  }

  set(KEYS.POSTS, posts);
  renderFeed();
}

// Save a comment, publish it, then redraw.
function addComment(postId, rawText) {
  const text = rawText.trim();
  if (!text) return;

  const posts = get(KEYS.POSTS) || [];
  const post = posts.find(p => p.id === postId);
  if (!post) return;

  const comment = {
    id: 'c_' + Date.now(),
    authorId: user.id,
    text,
    createdAt: new Date().toISOString()
  };
  post.comments.push(comment);
  set(KEYS.POSTS, posts);

  publish({
    type: 'comment',
    actorId: user.id,
    postId,
    postAuthorId: post.authorId,
    commentId: comment.id,
    commentText: text
  });

  renderFeed();
}

// Remove a post, but only if the current user wrote it.
function deletePost(postId) {
  const posts = get(KEYS.POSTS) || [];
  const post = posts.find(p => p.id === postId);
  if (!post || post.authorId !== user.id) return;

  if (!confirm('Delete this post? This cannot be undone.')) return;

  set(KEYS.POSTS, posts.filter(p => p.id !== postId));
  renderFeed();
}

// Hide a post for everyone. Only a moderator may do this.
function hidePost(postId) {
  if (user.role !== 'moderator') return;

  const reason = prompt('Hide this post from everyone?\nEnter a reason (optional):');
  if (reason === null) return;

  const posts = get(KEYS.POSTS) || [];
  const post = posts.find(p => p.id === postId);
  if (!post) return;

  post.hidden = true;
  post.hiddenReason = reason.trim() || 'Moderation action';
  set(KEYS.POSTS, posts);
  renderFeed();
}

// Who to follow: people you don't follow yet, with a Follow button.
function renderWhoToFollow() {
  const box = document.getElementById('who-to-follow');
  box.innerHTML = '';

  const follows = get(KEYS.FOLLOWS) || {};
  const mine = follows[user.id] || [];
  const suggestions = users
    .filter(u => u.id !== user.id && !mine.includes(u.id))
    .slice(0, 5);

  if (suggestions.length === 0) {
    box.textContent = 'You follow everyone.';
    return;
  }

  suggestions.forEach(u => {
    const row = document.createElement('div');
    row.className = 'who-row';

    const link = document.createElement('a');
    link.className = 'who-name';
    link.href = `profile.html?id=${u.id}`;
    link.textContent = u.name;

    const btn = document.createElement('button');
    btn.className = 'btn btn-sm btn-accent';
    btn.textContent = 'Follow';
    btn.addEventListener('click', () => followUser(u.id));

    row.append(makeAvatar(u, true), link, btn);
    box.appendChild(row);
  });
}

function followUser(targetId) {
  const follows = get(KEYS.FOLLOWS) || {};
  const mine = follows[user.id] || [];
  if (mine.includes(targetId)) return;

  follows[user.id] = [...mine, targetId];
  set(KEYS.FOLLOWS, follows);
  publish({ type: 'follow', actorId: user.id, targetUserId: targetId });
  renderWhoToFollow();
}

// Load more.
document.getElementById('load-more-btn').addEventListener('click', () => renderFeed(false));

// Simulator controls.
const simToggle = document.getElementById('sim-toggle');
const simPause = document.getElementById('sim-pause-btn');
let simPaused = false;

simToggle.addEventListener('change', () => {
  if (simToggle.checked) {
    startSimulator();
    simPause.disabled = false;
  } else {
    stopSimulator();
    simPause.disabled = true;
  }
});

simPause.addEventListener('click', () => {
  simPaused = !simPaused;
  setPaused(simPaused);
  simPause.textContent = simPaused ? 'Resume' : 'Pause';
});

// First draw on page load. Keep these last.
renderWhoToFollow();
renderFeed();