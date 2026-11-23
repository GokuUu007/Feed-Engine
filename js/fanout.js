// fanout.js
// Turns each event into notifications for the right users.
// Importing this file turns the listener on.

import { EventBus } from './eventBus.js';
import { get, set, KEYS, users, posts } from './storage.js';

const MAX_NOTIFICATIONS_PER_USER = 200;

// Returns the display name for a user ID, or a fallback if not found.
function displayName(userId) {
  return users().find((user) => user.id === userId)?.name || 'A member';
}

// Returns the first name in lowercase, with punctuation removed.
// "Mira Patel" -> "mira", "Ms. Joseph" -> "ms"
function firstNameOf(user) {
  return user.name.split(/\s+/)[0].replace(/[^\w]/g, '').toLowerCase();
}

// Builds the notification text for each event type.
function notificationText(event) {
  const actor = displayName(event.actorId);

  switch (event.type) {
    case 'like':
      return `${actor} liked your post`;
    case 'follow':
      return `${actor} started following you`;
    case 'comment':
      return `${actor} commented on your post`;
    default:
      return `${actor} mentioned you`;
  }
}

// Works out which user IDs should receive a notification for this event.
function findRecipients(event, post) {
  const recipients = [];

  if (['like', 'comment'].includes(event.type) && post) {
    recipients.push(post.authorId);
  }

  if (event.type === 'follow') {
    recipients.push(event.recipientId);
  }

  if (event.type === 'post' && post) {
    // Each @word in the post text matches members by first name.
    // If two members share a first name, both are notified.
    for (const match of post.text.matchAll(/@(\w+)/g)) {
      const mentioned = match[1].toLowerCase();

      users()
        .filter((user) => firstNameOf(user) === mentioned)
        .forEach((user) => recipients.push(user.id));
    }
  }

  return [...new Set(recipients)];
}

// Handles one event: creates notifications, saves them, then announces them.
function handleEvent(event) {
  const post = posts().find((p) => p.id === event.postId);
  const recipients = findRecipients(event, post);
  const store = get(KEYS.notifications, {});
  const created = [];

  // Step 1: build every notification and add it to the store.
  for (const recipientId of recipients) {
    // Never notify someone about their own action.
    if (!recipientId || recipientId === event.actorId) continue;

    const notification = {
      id: crypto.randomUUID(),
      recipientId,
      eventId: event.id,
      type: event.type,
      text: notificationText(event),
      postId: event.postId,
      commentId: event.commentId || null,
      read: false,
      at: event.at,
    };

    store[recipientId] = [notification, ...(store[recipientId] || [])].slice(
      0,
      MAX_NOTIFICATIONS_PER_USER
    );
    created.push(notification);
  }

  // Step 2: save everything first.
  set(KEYS.notifications, store);
  set(KEYS.last, event);

  // Step 3: announce only after the data is saved, so listeners read fresh data.
  for (const notification of created) {
    window.dispatchEvent(
      new CustomEvent('fe:notification', { detail: notification })
    );
  }
}

// Listen for every event sent by eventBus.js.
window.addEventListener('fe:event', (e) => handleEvent(e.detail));

// Creates an event and sends it through the bus.
// Extra fields (like recipientId or commentId) are added to the event.
export function publish(type, actorId, postId, extra = {}) {
  EventBus.publish({
    id: crypto.randomUUID(),
    type,
    actorId,
    postId,
    at: new Date().toISOString(),
    ...extra,
  });
}