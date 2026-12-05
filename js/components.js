// components.js
// Shared UI used by every page: the navigation shell, post cards,
// the composer, follow buttons, the notification bell, and toasts.

import { users, posts, follows, notifications, set, KEYS } from './storage.js';
import { currentUser, isModerator, logout } from './session.js';
import { publish } from './fanout.js';

const THEME_KEY = 'fe_theme';
const savedTheme = localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
document.documentElement.dataset.theme = savedTheme;

// Sets the active theme ('light' or 'dark'), saves it, and updates the toggle button.
export function setTheme(theme) {
  const value = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = value;
  localStorage.setItem(THEME_KEY, value);

  const btn = document.getElementById('theme-toggle');
  if (btn) {
    btn.setAttribute('aria-pressed', value === 'dark' ? 'true' : 'false');
    btn.setAttribute(
      'aria-label',
      value === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
    );
    btn.textContent = value === 'dark' ? '☀' : '◐';
  }
}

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
  return `<span class="avatar ${large ? 'large' : ''}" style="--avatar:${esc(user.avatar.color)};--avatar-text:${esc(user.avatar.textColor)}" data-user-id="${esc(user.id)}" tabindex="0" role="link" aria-label="View ${esc(user.name)}'s profile">${esc(user.avatar.initials)}</span>`;
}

// Formats an event date to "Dec 6".
export function formatEventDate(dateStr) {
  if (!dateStr) return '';
  const parts = String(dateStr).split('T')[0].split('-');
  if (parts.length === 3) {
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) {
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  return dateStr;
}

// Draws the whole page frame into #app, then wires up the shared controls.
export function shell(active, title = 'Home') {
  const user = currentUser();
  const unread = (notifications()[user?.id] || []).filter((n) => !n.read).length;

  const nav = `<a class="nav-link ${active === 'feed' ? 'active' : ''}" href="feed.html"><span class="nav-symbol">⌂</span>Home</a><span class="nav-link is-soon" aria-disabled="true"><span class="nav-symbol">▦</span>Events<span class="soon-tag">Soon</span></span><span class="nav-link is-soon" aria-disabled="true"><span class="nav-symbol">◇</span>Clubs<span class="soon-tag">Soon</span></span><a class="nav-link ${active === 'discover' ? 'active' : ''}" href="discover.html"><span class="nav-symbol">◌</span>Find Your People</a><hr class="nav-divider"><a class="nav-link ${active === 'notifications' ? 'active' : ''}" href="notifications.html"><span class="nav-symbol">♧</span>Notifications <span class="unread-count" data-unread ${unread ? '' : 'hidden'}>${unread}</span></a><a class="nav-link ${active === 'profile' ? 'active' : ''}" href="profile.html"><span class="nav-symbol">◉</span>Profile</a><span class="nav-link is-soon" aria-disabled="true"><span class="nav-symbol">⚙</span>Settings<span class="soon-tag">Soon</span></span>${isModerator(user) ? '<a class="nav-link" href="moderation.html"><span class="nav-symbol">⌁</span>Moderation</a>' : ''}`;

  document.getElementById('app').innerHTML = `<div class="app-layout"><aside class="left-rail"><a class="brand" href="feed.html"><span class="brand-mark">F</span> FeedEngine</a><nav class="nav-links" aria-label="Main navigation">${nav}</nav><div class="nav-bottom"><a class="reset-link" href="login.html" id="sign-out">↗ Switch demo user</a><div class="nav-profile">${avatar(user)}<span>${esc(user.name)}<br><small>${esc(user.role)}</small></span><span class="nav-chevron" aria-hidden="true">⌄</span></div></div></aside><main class="main-column"><header class="topbar"><form class="topsearch" role="search" action="feed.html" method="get"><span class="topsearch-icon" aria-hidden="true">⌕</span><input type="search" name="q" aria-label="Search posts" placeholder="Search posts, events, or clubs…"><kbd>⌘ K</kbd></form><button type="button" class="icon-button theme-toggle" id="theme-toggle" aria-label="Switch to dark theme" aria-pressed="false">◐</button><div class="bell-wrap"><button type="button" class="icon-button" aria-label="Notifications, ${unread} unread" id="bell">♧<span class="unread-count" data-unread ${unread ? '' : 'hidden'}>${unread}</span></button><div class="notification-dropdown" id="dropdown"></div></div><div class="top-avatar" data-user-id="${esc(user.id)}" tabindex="0" role="link" aria-label="View your profile">${esc(user.name.slice(0,1))}</div></header><div id="page-content"></div></main><aside class="right-rail"><section class="side-card"><div class="card-head"><h3>Upcoming Events</h3><a href="feed.html?tag=event" class="see-all">See all →</a></div><div id="upcoming-events" class="event-list"></div></section><section class="side-card"><div class="card-head"><h3>Notifications</h3><a href="notifications.html" class="see-all">See all →</a></div><div id="notice-preview" class="people-list"></div></section><section class="side-card"><div class="card-head"><h3>Trending Discussions</h3></div><div id="trending" class="people-list"></div></section><section class="side-card"><h3>Who to follow</h3><div id="follow-suggestions" class="people-list"></div></section><section class="side-card"><h3>Community pulse</h3><div class="sim-row"><label for="simulator-toggle">Activity simulator</label><input id="simulator-toggle" class="switch" type="checkbox" aria-label="Pause or resume activity simulator"></div><div class="sim-caption" id="sim-status">Paused — switch on to see activity</div></section><section class="side-card"><h3>A little reminder</h3><div class="sim-caption">Good ideas grow when they’re shared. Drop a thought in the feed.</div></section></aside></div><nav class="bottom-tabs" aria-label="Mobile navigation"><a class="${active === 'feed' ? 'active' : ''}" href="feed.html"><span class="nav-symbol">⌂</span>Feed</a><a class="${active === 'notifications' ? 'active' : ''}" href="notifications.html"><span class="nav-symbol">♧</span>Notifications</a><a class="${active === 'profile' ? 'active' : ''}" href="profile.html"><span class="nav-symbol">◉</span>Profile</a></nav><div class="toast-stack" id="toast-stack" aria-live="polite"></div>`;

  document.getElementById('sign-out').addEventListener('click', (event) => {
    event.preventDefault();
    logout();
  });

  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
  });
  setTheme(savedTheme);

  fillUpcomingEvents();
  fillNoticePreview();
  fillTrending();
  fillSuggestions();
  fillMyEvents();
  bindBell();
  window.addEventListener('fe:notification', (e) => toast(e.detail));
  window.addEventListener('fe:change', refreshBadges);
}

// Updates every unread badge, bell label, and panels to current state.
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

  fillUpcomingEvents();
  fillNoticePreview();
  fillTrending();
  fillMyEvents();
}

// Fills the "Upcoming Events" side card with up to 3 upcoming event posts.
export function fillUpcomingEvents() {
  const box = document.getElementById('upcoming-events');
  if (!box) return;

  const eventPosts = posts()
    .filter((p) => !p.hidden && p.type === 'event')
    .sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate))
    .slice(0, 3);

  if (!eventPosts.length) {
    box.innerHTML = '<div class="sim-caption">No upcoming events.</div>';
    return;
  }

  box.innerHTML = eventPosts
    .map((p) => {
      const parts = String(p.eventDate || '').split('T')[0].split('-');
      let monthShort = '';
      let dayNumber = '';
      if (parts.length === 3) {
        const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        monthShort = d.toLocaleDateString('en-US', { month: 'short' });
        dayNumber = d.getDate();
      } else {
        const d = new Date(p.eventDate);
        if (!isNaN(d.getTime())) {
          monthShort = d.toLocaleDateString('en-US', { month: 'short' });
          dayNumber = d.getDate();
        }
      }

      const firstLine = (p.text || '').split('\n')[0].trim();
      const title = firstLine.slice(0, 40);
      const seatsLeft = Math.max(0, Number(p.seats || 0) - (p.registrations?.length || 0));

      return `<div class="event-row"><div class="event-date">${esc(monthShort)}<strong>${esc(dayNumber)}</strong></div><div class="event-info" style="min-width:0;flex:1"><div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><a href="post.html?id=${encodeURIComponent(p.id)}">${esc(title)}</a></div><div style="font-size:11px;color:#6b7280;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.venue)} · <span class="event-chip">${seatsLeft} seats left</span></div></div></div>`;
    })
    .join('');
}

// Fills the "Notifications" side card with up to 3 newest notifications.
export function fillNoticePreview() {
  const box = document.getElementById('notice-preview');
  if (!box) return;

  const user = currentUser();
  const list = user ? notifications()[user.id] || [] : [];
  const newest = list.slice(0, 3);

  if (!newest.length) {
    box.innerHTML = '<div class="sim-caption">No notifications yet.</div>';
    return;
  }

  const noticeIcons = {
    like: '<span class="notice-icon is-red" aria-hidden="true">♥</span>',
    comment: '<span class="notice-icon is-blue" aria-hidden="true">💬</span>',
    follow: '<span class="notice-icon is-teal" aria-hidden="true">＋</span>',
    mention: '<span class="notice-icon is-orange" aria-hidden="true">@</span>',
  };

  box.innerHTML = newest
    .map((n) => {
      const icon =
        noticeIcons[n.type] || '<span class="notice-icon" aria-hidden="true">•</span>';
      return `<div class="person-row">${icon}<div class="user-info"><div>${esc(n.text)}</div><div style="font-size:11px;color:#6b7280">${ago(n.at)}</div></div></div>`;
    })
    .join('');
}

// Fills the "Trending Discussions" side card with top 3 commented posts.
export function fillTrending() {
  const box = document.getElementById('trending');
  if (!box) return;

  const visiblePosts = posts().filter(
    (p) => !p.hidden && Array.isArray(p.comments) && p.comments.length > 0
  );
  const topDiscussions = visiblePosts
    .sort((a, b) => b.comments.length - a.comments.length)
    .slice(0, 3);

  if (!topDiscussions.length) {
    box.innerHTML = '<div class="sim-caption">No discussions yet.</div>';
    return;
  }

  box.innerHTML = topDiscussions
    .map((p) => {
      const firstLine = (p.text || '').split('\n')[0].trim();
      const title = firstLine.slice(0, 40);
      return `<div class="person-row"><div class="user-info"><div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><a href="post.html?id=${encodeURIComponent(p.id)}">${esc(title)}</a></div><div style="font-size:11px;color:#6b7280"><span class="trend-arrow" aria-hidden="true">↗</span>${p.comments.length} replies</div></div></div>`;
    })
    .join('');
}

// Fills the "My events" side card with events the user is registered for.
export function fillMyEvents() {
  const box = document.getElementById('my-events');
  if (!box) return;

  const user = currentUser();
  if (!user) {
    box.innerHTML = '<div class="sim-caption">No events yet.</div>';
    return;
  }

  const myEvents = posts()
    .filter(
      (p) =>
        p.type === 'event' &&
        Array.isArray(p.registrations) &&
        p.registrations.includes(user.id)
    )
    .sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate));

  if (!myEvents.length) {
    box.innerHTML = '<div class="sim-caption">No events yet.</div>';
    return;
  }

  box.innerHTML = myEvents
    .map((p) => {
      const date = formatEventDate(p.eventDate);
      const title = p.text ? p.text.slice(0, 40) : '';
      return `<div class="person-row"><div class="user-info">${esc(date)} · ${esc(title)}</div></div>`;
    })
    .join('');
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
  const type = post.type || 'text';
  const pinned = Boolean(post.pinned);
  const acknowledgements = post.acknowledgements || [];

  const roleClass =
    author.role === 'Moderator' ? 'moderator' : author.role === 'Club Lead' ? 'lead' : '';

  const pinButton = isModerator(user)
    ? `<button type="button" class="post-menu" data-pin="${esc(post.id)}">${pinned ? 'Unpin' : 'Pin'}</button>`
    : '';

  const hideButton =
    isModerator(user) && !post.hidden
      ? `<button type="button" class="post-menu" data-hide="${esc(post.id)}" aria-label="Hide post">•••</button>`
      : '';

  const pinnedLabel = pinned ? '<div class="pinned-label">Pinned</div>' : '';

  const kindLabel =
    type === 'announcement'
      ? '<div class="post-kind">Club Update</div>'
      : type === 'event'
        ? '<div class="post-kind">Event</div>'
        : '';

  const rawText = String(post.text || '');
  const breakIndex = rawText.indexOf('\n');
  let rawTitle = '';
  let rawBody = rawText;
  if (breakIndex !== -1) {
    const firstLine = rawText.slice(0, breakIndex).replace(/\r$/, '');
    const rest = rawText.slice(breakIndex + 1);
    if (firstLine.length <= 60 && rest.trim() !== '') {
      rawTitle = firstLine;
      rawBody = rest;
    }
  }

  const titleHtml = rawTitle ? `<h3 class="post-title">${esc(rawTitle)}</h3>` : '';

  // Turns #hashtags into links after the text has been escaped.
  const text = esc(rawBody)
    .replace(/(#\w+)/g, '<a href="feed.html?tag=$1">$1</a>')
    .replace(/\n/g, '<br>');

  const acknowledged = Boolean(user && acknowledgements.includes(user.id));
  const ackButton =
    type === 'announcement'
      ? `<button type="button" class="action-button ack-button" data-ack="${esc(post.id)}" aria-pressed="${acknowledged}">✓ Acknowledge · ${acknowledgements.length}</button>`
      : '';

  let eventBox = '';
  if (type === 'event') {
    const registrations = Array.isArray(post.registrations) ? post.registrations : [];
    const seats = Number(post.seats || 0);
    const seatsLeft = seats - registrations.length;
    const isRegistered = Boolean(user && registrations.includes(user.id));
    const dateTime = `${formatEventDate(post.eventDate)} · ${esc(post.eventTime)}`;
    const seatsText = seatsLeft > 0 ? `${seatsLeft} seats left` : 'Full';

    let btnHtml = '';
    if (isRegistered) {
      btnHtml = `<button type="button" class="btn-cancel" data-cancel="${esc(post.id)}">Cancel registration</button>`;
    } else if (seatsLeft > 0) {
      btnHtml = `<button type="button" class="btn-register" data-register="${esc(post.id)}">Register</button>`;
    } else {
      btnHtml = `<button type="button" class="btn-full" disabled>Full</button>`;
    }

    eventBox = `<div class="event-box"><div class="event-meta"><div>${dateTime}</div><div>${esc(post.venue)} · ${seatsText}</div></div>${btnHtml}</div>`;
  }

  const deleteButton =
    post.authorId === user.id
      ? `<button type="button" class="action-button" data-delete="${esc(post.id)}">Delete</button>`
      : '';

  return `<article class="post-card" data-post-id="${esc(post.id)}">${pinnedLabel}<div class="post-head">${avatar(author)}<div class="post-meta"><a class="post-author" href="profile.html?id=${esc(author.id)}">${esc(author.name)}</a> <span class="role-badge ${roleClass}">${esc(author.role)}</span><div class="post-time">${ago(post.createdAt)}</div></div>${pinButton}${hideButton}</div>${kindLabel}${titleHtml}<p class="post-text">${text}</p>${eventBox}<div class="post-actions"><button type="button" class="action-button ${liked ? 'liked' : ''}" data-like="${esc(post.id)}" aria-pressed="${liked}" aria-label="${liked ? 'Unlike' : 'Like'} post by ${esc(author.name)}, ${post.likes.length} likes">${liked ? '♥' : '♡'} ${post.likes.length}</button><a class="action-button" href="post.html?id=${encodeURIComponent(post.id)}">▢ ${post.comments.length} comments</a>${ackButton}${deleteButton}</div></article>`;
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

  root.querySelectorAll('[data-ack]').forEach((button) => {
    button.onclick = (e) => {
      e.preventDefault();
      toggleAck(button.dataset.ack);
    };
  });

  root.querySelectorAll('[data-pin]').forEach((button) => {
    button.onclick = (e) => {
      e.preventDefault();
      togglePin(button.dataset.pin);
    };
  });

  root.querySelectorAll('[data-register]').forEach((button) => {
    button.onclick = (e) => {
      e.preventDefault();
      registerEvent(button.dataset.register);
    };
  });

  root.querySelectorAll('[data-cancel]').forEach((button) => {
    button.onclick = (e) => {
      e.preventDefault();
      cancelRegistration(button.dataset.cancel);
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

// Toggles the logged-in user's acknowledgement on an announcement.
function toggleAck(id) {
  const user = currentUser();
  if (!user) return;

  const all = posts();
  const post = all.find((p) => p.id === id);
  if (!post) return;

  if (!Array.isArray(post.acknowledgements)) {
    post.acknowledgements = [];
  }

  const index = post.acknowledgements.indexOf(user.id);
  if (index >= 0) {
    post.acknowledgements.splice(index, 1);
  } else {
    post.acknowledgements.push(user.id);
  }

  set(KEYS.posts, all);
  syncPostCard(id);
}

// Pins or unpins a post. Moderators only.
function togglePin(id) {
  const user = currentUser();
  if (!isModerator(user)) return;

  const all = posts();
  const post = all.find((p) => p.id === id);
  if (!post) return;

  post.pinned = !post.pinned;

  set(KEYS.posts, all);
  syncPostCard(id);
}

// Registers the logged-in user for an event.
function registerEvent(id) {
  const user = currentUser();
  if (!user) return;

  const all = posts();
  const post = all.find((p) => p.id === id);
  if (!post) return;

  if (!Array.isArray(post.registrations)) {
    post.registrations = [];
  }

  if (post.registrations.includes(user.id)) return;
  if (post.registrations.length >= Number(post.seats || 0)) return;

  post.registrations.push(user.id);
  set(KEYS.posts, all);
  syncPostCard(id);
  fillMyEvents();
}

// Cancels the logged-in user's registration for an event.
function cancelRegistration(id) {
  const user = currentUser();
  if (!user) return;

  const all = posts();
  const post = all.find((p) => p.id === id);
  if (!post) return;

  if (!Array.isArray(post.registrations)) {
    post.registrations = [];
  }

  const index = post.registrations.indexOf(user.id);
  if (index >= 0) {
    post.registrations.splice(index, 1);
    set(KEYS.posts, all);
    syncPostCard(id);
    fillMyEvents();
  }
}

// Returns the HTML for the post composer box.
export function postComposer() {
  return `<form class="composer" id="composer"><input type="hidden" name="type" value="text"><div class="avatar">${esc(currentUser().name.slice(0, 1))}</div><div class="composer-main"><textarea name="text" maxlength="280" placeholder="Share an update with your club…" aria-label="Share an update with your club…" required></textarea><div class="event-field"><input name="eventDate" type="date" required><input name="eventTime" type="text" maxlength="20" placeholder="Time, e.g. 9:00 AM" required><input name="venue" type="text" maxlength="60" placeholder="Venue" required><input name="seats" type="number" min="1" max="500" value="50" required></div><div class="composer-footer"><span class="char-count" id="char-count">0 / 280</span><button type="button" class="type-chip active" data-type="text" aria-pressed="true">Text</button><button type="button" class="type-chip" data-type="event" aria-pressed="false">Event</button><button type="button" class="type-chip" data-type="announcement" aria-pressed="false">Announcement</button><button type="submit" class="btn-primary" id="post-submit" disabled>Post →</button></div></div></form>`;
}

// Connects the composer: live character count, enable/disable Post, and saving a new post.
export function setupComposer(form) {
  const text = form.querySelector('textarea');
  const counter = form.querySelector('#char-count');
  const submit = form.querySelector('#post-submit');
  const typeInput = form.querySelector('input[name="type"]');
  const typeButtons = form.querySelectorAll('button[data-type]');

  const updateEventFields = (isEvent) => {
    form.classList.toggle('show-event', isEvent);
    form.querySelectorAll('.composer-main').forEach((el) => el.classList.toggle('show-event', isEvent));
    form.querySelectorAll('.event-field input').forEach((input) => {
      input.disabled = !isEvent;
    });
  };

  updateEventFields(typeInput?.value === 'event');

  typeButtons.forEach((btn) => {
    btn.onclick = () => {
      const isEvent = btn.dataset.type === 'event';
      if (typeInput) {
        typeInput.value = btn.dataset.type;
      }
      typeButtons.forEach((b) => {
        const isActive = b === btn;
        b.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        b.classList.toggle('active', isActive);
      });
      updateEventFields(isEvent);
    };
  });

  text.oninput = () => {
    counter.textContent = `${text.value.length} / 280`;
    counter.classList.toggle('limit', text.value.length >= 280);
    submit.disabled = !text.value.trim() || text.value.length > 280;
  };

  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!text.value.trim() || text.value.length > 280) return;

    const user = currentUser();
    const type = form.querySelector('input[name="type"]')?.value || 'text';

    if (type === 'event') {
      const eventDate = form.querySelector('input[name="eventDate"]')?.value?.trim();
      const eventTime = form.querySelector('input[name="eventTime"]')?.value?.trim();
      const venue = form.querySelector('input[name="venue"]')?.value?.trim();
      const seatsRaw = form.querySelector('input[name="seats"]')?.value?.trim();
      const seats = Number(seatsRaw);

      if (!eventDate || !eventTime || !venue || !seatsRaw) return;
      if (!Number.isInteger(seats) || seats < 1 || seats > 500) return;
    }

    const post = {
      id: crypto.randomUUID(),
      authorId: user.id,
      type,
      pinned: false,
      acknowledgements: [],
      text: text.value.trim(),
      createdAt: new Date().toISOString(),
      likes: [],
      comments: [],
      hidden: false,
      hiddenReason: '',
    };

    if (type === 'event') {
      post.eventDate = form.querySelector('input[name="eventDate"]').value.trim();
      post.eventTime = form.querySelector('input[name="eventTime"]').value.trim();
      post.venue = form.querySelector('input[name="venue"]').value.trim();
      post.seats = Number(form.querySelector('input[name="seats"]').value.trim());
      post.registrations = [];
    }

    const all = posts();
    all.unshift(post);
    set(KEYS.posts, all);

    const { publish } = await import('./fanout.js');
    publish('post', user.id, post.id);

    toast({ text: 'Posted!', postId: post.id });

    text.value = '';
    counter.textContent = '0 / 280';
    submit.disabled = true;
    if (form.querySelector('input[name="eventDate"]')) {
      form.querySelector('input[name="eventDate"]').value = '';
      form.querySelector('input[name="eventTime"]').value = '';
      form.querySelector('input[name="venue"]').value = '';
      form.querySelector('input[name="seats"]').value = '50';
    }
  };
}


document.addEventListener('click', (e) => {
  const avatarEl = e.target.closest('[data-user-id]');
  if (!avatarEl) return;
  // Login cards use the same avatar. Clicking a login card must log in, not open a profile.
  if (e.target.closest('.user-card')) return;
  location.href = `profile.html?id=${encodeURIComponent(avatarEl.dataset.userId)}`;
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const avatarEl = document.activeElement?.closest?.('[data-user-id]');
  if (!avatarEl || avatarEl !== document.activeElement) return;
  if (avatarEl.closest('.user-card')) return;
  location.href = `profile.html?id=${encodeURIComponent(avatarEl.dataset.userId)}`;
});
