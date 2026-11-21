import { subscribe } from './eventBus.js';
import { get, set, KEYS } from './storage.js';

let started = false;

// One notification record. The page that shows it only needs these fields.
function makeNotification(type, actorId, postId) {
  return {
    id: 'n_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    type,
    actorId,
    postId: postId || null,
    createdAt: new Date().toISOString(),
    read: false
  };
}

// Add a notification to one user's list, newest first, keeping at most 200.
function addNotification(recipientId, notif) {
  const all = get(KEYS.NOTIFICATIONS) || {};
  const list = all[recipientId] || [];
  list.unshift(notif);
  all[recipientId] = list.slice(0, 200);
  set(KEYS.NOTIFICATIONS, all);
}

// Register the listeners once. Calling it twice does nothing.
export function initFanout() {
  if (started) return;
  started = true;

    subscribe('like', e => {
    if (e.actorId === e.postAuthorId) return; // never notify yourself

    // Skip if this actor already has a like notification on this post.
    const existing = (get(KEYS.NOTIFICATIONS) || {})[e.postAuthorId] || [];
    const duplicate = existing.some(n =>
      n.type === 'like' && n.actorId === e.actorId && n.postId === e.postId
    );
    if (duplicate) return;

    addNotification(e.postAuthorId, makeNotification('like', e.actorId, e.postId));
  });

  subscribe('comment', e => {
    if (e.actorId === e.postAuthorId) return;
    addNotification(e.postAuthorId, makeNotification('comment', e.actorId, e.postId));
  });

  subscribe('follow', e => {
    addNotification(e.targetUserId, makeNotification('follow', e.actorId, null));
  });
}