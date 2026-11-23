// components.js
// Shared UI used by every page: the navigation shell, post cards,
// the composer, follow buttons, the notification bell, and toasts.

import { users, posts, follows, notifications, set, KEYS } from './storage.js';
import { currentUser, isModerator, logout } from './session.js';
import { publish } from './fanout.js';

// Escapes text so it can be placed safely inside HTML.
export const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) =>
    ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[char]
  );

// Returns a short "time ago" label such as "now", "5 m ago", or "2 h ago".
export const ago = (value) => {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value)) / 60000));

  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes} m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`;
  return `${Math.floor(minutes / 1440)} d ago`;
};

// Returns the colored initials circle for a user.
export function avatar(user, large = false) {
  return `<span class="avatar ${large ? 'large' : ''}" style="--avatar:${esc(user.avatar.color)};--avatar-text:${esc(user.avatar.textColor)}" aria-hidden="true">${esc(user.avatar.initials)}</span>`;
}

// Draws the whole page frame into #app, then wires up the shared controls.
export function shell(active, title = 'Home') {
  const user = currentUser();
  const unread = (notifications()[user?.id] || []).filter((n) => !n.read).length;

  const nav = `<a class="nav-link ${active === 'feed' ? 'active' : ''}" href="feed.html"><span class="nav-symbol">⌂</span>Home</a><a class="nav-link ${active === 'notifications' ? 'active' : ''}" href="notifications.html"><span class="nav-symbol">♧</span>Notifications <span class="unread-count" data-unread ${unread ? '' : 'hidden'}>${unread}</span></a><a class="nav-link ${active === 'profile' ? 'active' : ''}" href="profile.html"><span class="nav-symbol">◉</span>Profile</a>${isModerator(user) ? '<a class="nav-link" href="moderation.html"><span class="nav-symbol">⌁</span>Moderation</a>' : ''}`;

  document.getElementById('app').innerHTML = `<div class="app-layout"><aside class="left-rail"><a class="brand" href="feed.html"><span class="brand-mark">F</span> FeedEngine</a><nav class="nav-links" aria-label="Main navigation">${nav}</nav><div class="nav-bottom"><a class="reset-link" href="login.html" id="sign-out">↗ Switch demo user</a><div class="nav-profile">${avatar(user)}<span>${esc(user.name)}<br><small>${esc(user.role)}</small></span></div></div></aside><main class="main-column"><header class="topbar"><div><h1 class="page-title">${title}</h1><span class="sub-title">Your club, in the loop.</span></div><div class="bell-wrap"><button type="button" class="icon-button" aria-label="Notifications, ${unread} unread" id="bell">♧<span class="unread-count" data-unread ${unread ? '' : 'hidden'}>${unread}</span></button><div class="notification-dropdown" id="dropdown"></div></div></header><div id="page-content"></div></main><aside class="right-rail"><section class="side-card"><h3>Who to follow</h3><div id="follow-suggestions" class="people-list"></div></section><section class="side-card"><h3>Community pulse</h3><div class="sim-row"><label for="simulator-toggle">Activity simulator</label><input id="simulator-toggle" class="switch" type="checkbox" aria-label="Pause or resume activity simulator"></div><div class="sim-caption" id="sim-status">Paused — switch on to see activity</div></section><section class="side-card"><h3>A little reminder</h3><div class="sim-caption">Good ideas grow when they’re shared. Drop a thought in the feed.</div></section></aside></div><nav class="bottom-tabs" aria-label="Mobile navigation"><a class="${active === 'feed' ? 'active' : ''}" href="feed.html"><span class="nav-symbol">⌂</span>Feed</a><a class="${active === 'notifications' ? 'active' : ''}" href="notifications.html"><span class="nav-symbol">♧</span>Notifications</a><a class="${active === 'profile' ? 'active' : ''}" href="profile.html"><span class="nav-symbol">◉</span>Profile</a></nav><div class="toast-stack" id="toast-stack" aria-live="polite"></div>`;

  document.getElementById('sign-out').addEventListener('click', (event) => {
    event.preventDefault();
    logout();
  });

  fillSuggestions();
  bindBell();
  window.addEventListener('fe:notification', (e) => toast(e.detail));
  window.addEventListener('fe:change', refreshBadges);
}

// Updates every unread badge and the bell's label to the current count.
export function refreshBadges() {
  const user = currentUser();
  if (!user) return;

  const count = (notifications()[user.id] || []).filter((n) => !n.read).length;

  document.querySelectorAll('[data-unread]').forEach((badge) => {
    badge.textContent = count;
    badge.hidden = !count;
  });

  document
    .getElementById('bell')
    ?.setAttribute('aria-label', `Notifications, ${count} unread`);
}

// Fills the "Who to follow" list with up to 4 other users.
function fillSuggestions() {
  const box = document.getElementById('follow-suggestions');
  if (!box) return;

  const user = currentUser();
  const following = follows()[user.id] || [];

  box.innerHTML = users()
    .filter((u) => u.id !== user.id)
    .slice(0, 4)
    .map((u) => {
      const isFollowing = following.includes(u.id);
      return `<div class="person-row">${avatar(u)}<div class="user-info"><div class="user-name">${esc(u.name)}</div></div><button type="button" class="follow-btn ${isFollowing ? 'following' : ''}" data-follow="${u.id}">${isFollowing ? 'Following' : 'Follow'}</button></div>`;
    })
    .join('');

  box.querySelectorAll('[data-follow]').forEach((button) => {
    button.onclick = () => toggleFollow(button.dataset.follow);
  });
}

// Follows or unfollows a user. Only following publishes a notification event.
export function toggleFollow(id) {
  const user = currentUser();
  const data = follows();
  const list = data[user.id] || [];

  if (list.includes(id)) {
    data[user.id] = list.filter((x) => x !== id);
  } else {
    data[user.id] = [...list, id];
    import('./fanout.js').then(({ publish }) =>
      publish('follow', user.id, null, { recipientId: id })
    );
  }

  set(KEYS.follows, data);

  const button = [...document.querySelectorAll('[data-follow]')].find(
    (item) => item.dataset.follow === id
  );

  if (button) {
    const following = data[user.id].includes(id);
    button.textContent = following ? 'Following' : 'Follow';
    button.classList.toggle('following', following);
  }

  document.dispatchEvent(new Event('fe:follow-change'));
}

// Shows a clickable toast. Keeps at most 3 toasts and counts the rest as "+N more".
export function toast(notification) {
  const stack = document.getElementById('toast-stack');
  if (!stack) return;

  const items = [...stack.querySelectorAll('.toast')];

  if (items.length >= 3) {
    items[0].remove();

    let more = stack.querySelector('.toast-more');
    if (!more) {
      more = document.createElement('div');
      more.className = 'toast-more';
      stack.append(more);
    }

    more.textContent = `+${Number(more.dataset.count || 0) + 1} more`;
    more.dataset.count = Number(more.dataset.count || 0) + 1;
  }

  const node = document.createElement('button');
  node.type = 'button';
  node.className = 'toast';
  node.textContent = notification.text;
  node.onclick = () => {
    const postPart = `post.html?id=${encodeURIComponent(notification.postId || '')}`;
    const commentPart = notification.commentId
      ? `&comment=${encodeURIComponent(notification.commentId)}`
      : '';
    location.href = postPart + commentPart;
  };

  stack.prepend(node);
  setTimeout(() => node.remove(), 5000);
}

// Opens or closes the bell dropdown and fills it with the 5 newest notifications.
function bindBell() {
  document.getElementById('bell')?.addEventListener('click', () => {
    const dropdown = document.getElementById('dropdown');
    dropdown.classList.toggle('show-dropdown');

    const user = currentUser();
    const items = (notifications()[user.id] || []).slice(0, 5);

    dropdown.innerHTML = items.length
      ? items
          .map(
            (n) =>
              `<button type="button" class="notification-item ${n.read ? '' : 'unread'}" data-post="${esc(n.postId || '')}">${esc(n.text)}<span class="notification-time">${ago(n.at)}</span></button>`
          )
          .join('') + '<a href="notifications.html">See all notifications →</a>'
      : '<div class="sim-caption">No notifications yet. They’ll show up here.</div>';

    dropdown.querySelectorAll('[data-post]').forEach((button) => {
      button.onclick = () => {
        location.href = `post.html?id=${encodeURIComponent(button.dataset.post)}`;
      };
    });
  });
}

// Returns the HTML for one post card.
export function postCard(post) {
  const user = currentUser();
  const author = users().find((u) => u.id === post.authorId) || users()[0];
  const liked = post.likes.includes(user.id);

  const roleClass =
    author.role === 'Moderator' ? 'moderator' : author.role === 'Club Lead' ? 'lead' : '';

  const hideButton =
    isModerator(user) && !post.hidden
      ? `<button type="button" class="post-menu" data-hide="${esc(post.id)}" aria-label="Hide post">•••</button>`
      : '';

  // Turns #hashtags into links after the text has been escaped.
  const text = esc(post.text)
    .replace(/(#\w+)/g, '<a href="feed.html?tag=$1">$1</a>')
    .replace(/\n/g, '<br>');

  const deleteButton =
    post.authorId === user.id
      ? `<button type="button" class="action-button" data-delete="${esc(post.id)}">Delete</button>`
      : '';

  return `<article class="post-card" data-post-id="${esc(post.id)}"><div class="post-head">${avatar(author)}<div class="post-meta"><a class="post-author" href="profile.html?id=${esc(author.id)}">${esc(author.name)}</a> <span class="role-badge ${roleClass}">${esc(author.role)}</span><div class="post-time">${ago(post.createdAt)}</div></div>${hideButton}</div><p class="post-text">${text}</p><div class="post-actions"><button type="button" class="action-button ${liked ? 'liked' : ''}" data-like="${esc(post.id)}" aria-pressed="${liked}" aria-label="${liked ? 'Unlike' : 'Like'} post by ${esc(author.name)}, ${post.likes.length} likes">${liked ? '♥' : '♡'} ${post.likes.length}</button><a class="action-button" href="post.html?id=${encodeURIComponent(post.id)}">▢ ${post.comments.length} comments</a>${deleteButton}</div></article>`;
}

// Attaches click handlers to the like, delete, and hide buttons inside root.
export function bindPostActions(root = document) {
  root.querySelectorAll('[data-like]').forEach((button) => {
    button.onclick = (e) => {
      e.preventDefault();
      toggleLike(button.dataset.like);
    };
  });

  root.querySelectorAll('[data-delete]').forEach((button) => {
    button.onclick = (e) => {
      e.preventDefault();
      deletePost(button.dataset.delete);
    };
  });

  root.querySelectorAll('[data-hide]').forEach((button) => {
    button.onclick = (e) => {
      e.preventDefault();
      hidePost(button.dataset.hide);
    };
  });
}

// Redraws one post card from storage. Removes it if the post was deleted or hidden.
export function syncPostCard(id) {
  const post = posts().find((item) => item.id === id);
  const card = [...document.querySelectorAll('[data-post-id]')].find(
    (item) => item.dataset.postId === id
  );
  if (!card) return;

  if (!post || post.hidden) {
    const wrapper =
      card.closest('li') ||
      (card.parentElement?.classList.contains('post-card') ? card.parentElement : card);
    wrapper.remove();
    return;
  }

  const template = document.createElement('template');
  template.innerHTML = postCard(post);
  const updated = template.content.firstElementChild;

  if (card.outerHTML !== updated.outerHTML) {
    card.replaceWith(updated);
    bindPostActions(updated);
  }
}

// Likes or unlikes a post. Liking someone else's post publishes a like event.
function toggleLike(id) {
  const user = currentUser();
  const all = posts();
  const post = all.find((p) => p.id === id);

  if (!post || post.authorId === user.id) return;

  const index = post.likes.indexOf(user.id);
  if (index >= 0) {
    post.likes.splice(index, 1);
  } else {
    post.likes.push(user.id);
    publish('like', user.id, id);
  }

  set(KEYS.posts, all);
  syncPostCard(id);
}

// Deletes your own post after confirmation.
function deletePost(id) {
  const user = currentUser();
  const all = posts();
  const post = all.find((p) => p.id === id);

  if (!post || post.authorId !== user.id) {
    return alert('You can only delete your own posts.');
  }

  if (confirm('Delete your post?')) {
    set(KEYS.posts, all.filter((p) => p.id !== id));
    syncPostCard(id);
  }
}

// Hides a post for everyone. Moderators only, with a reason and a confirm step.
function hidePost(id) {
  const user = currentUser();
  if (!isModerator(user)) return;

  const reason = prompt('Why should this post be hidden?');
  if (!reason?.trim()) return;

  if (!confirm('Hide this post from everyone? Members will no longer see it.')) return;

  const all = posts();
  const post = all.find((p) => p.id === id);

  if (post) {
    post.hidden = true;
    post.hiddenReason = reason.trim();
    set(KEYS.posts, all);
    syncPostCard(id);
  }
}

// Returns the HTML for the post composer box.
export function postComposer() {
  return `<form class="composer" id="composer"><div class="avatar">${esc(currentUser().name.slice(0, 1))}</div><div class="composer-main"><textarea name="text" maxlength="280" placeholder="What's happening in your club?" aria-label="What's happening in your club?" required></textarea><div class="composer-footer"><span class="char-count" id="char-count">0 / 280</span><button type="submit" class="btn-primary" id="post-submit" disabled>Post</button></div></div></form>`;
}

// Connects the composer: live character count, enable/disable Post, and saving a new post.
export function setupComposer(form) {
  const text = form.querySelector('textarea');
  const counter = form.querySelector('#char-count');
  const submit = form.querySelector('#post-submit');

  text.oninput = () => {
    counter.textContent = `${text.value.length} / 280`;
    counter.classList.toggle('limit', text.value.length >= 280);
    submit.disabled = !text.value.trim() || text.value.length > 280;
  };

  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!text.value.trim() || text.value.length > 280) return;

    const user = currentUser();
    const post = {
      id: crypto.randomUUID(),
      authorId: user.id,
      text: text.value.trim(),
      createdAt: new Date().toISOString(),
      likes: [],
      comments: [],
      hidden: false,
      hiddenReason: '',
    };

    const all = posts();
    all.unshift(post);
    set(KEYS.posts, all);

    const { publish } = await import('./fanout.js');
    publish('post', user.id, post.id);

    toast({ text: 'Posted!', postId: post.id });

    text.value = '';
    counter.textContent = '0 / 280';
    submit.disabled = true;
  };
}