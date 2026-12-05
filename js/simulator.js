// simulator.js
// Makes the demo feel live. Every 3 to 8 seconds it performs one random
// action (like, comment, new post, or follow) as another member.
// Every action is saved to localStorage before its event is published.

import { posts, users, follows, set, KEYS } from './storage.js';
import { currentUser } from './session.js';
import { publish } from './fanout.js';

const COMMENT_TEXTS = [
  'This is such a good idea!',
  'Count me in.',
  'Love seeing this come together.',
];

const POST_TEXTS = [
  'Little wins add up. What are you working on this week?',
  'Club meetup photos are up. Great energy today!',
  '#codingclub is planning something exciting.',
];

const ANNOUNCEMENT_TEXTS = [
  'Hackathon registrations are open! Join the 24-hour coding challenge.',
  'Club meetup moved to Block C this Friday. See you there.',
  'New project team forming. Reply if you want to join.',
];

const EVENT_TITLES = [
  'Hackathon 2026',
  'Design Club Meetup',
  'Coding Workshop',
  'Sports Trials',
];

const EVENT_TIMES = ['9:00 AM', '11:00 AM', '2:00 PM', '5:00 PM'];
const EVENT_VENUES = ['Auditorium', 'Block C', 'Ground', 'Lab 2'];

const MIN_DELAY_MS = 3000;
const EXTRA_RANDOM_DELAY_MS = 5000;

let timer = null;

// Returns one random item from a list, or undefined if the list is empty.
function pickRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

// Returns members who can act in the simulation.
// Excludes the logged-in user, and optionally one more member (such as a post's author).
function simulatedActors(excludeId = null) {
  const me = currentUser().id;
  return users().filter((u) => u.id !== me && u.id !== excludeId);
}

// Returns visible posts. Includes your own posts, so Journey A can happen.
function visiblePosts() {
  return posts().filter((p) => !p.hidden);
}

// A random member likes a random post they have not liked yet.
function simulateLike() {
  const all = posts();
  const post = pickRandom(all.filter((p) => !p.hidden));
  if (!post) return;

  const actor = pickRandom(
    simulatedActors(post.authorId).filter((u) => !post.likes.includes(u.id))
  );
  if (!actor) return;

  post.likes.push(actor.id);
  set(KEYS.posts, all);
  publish('like', actor.id, post.id);
}

// A random member comments on a random post.
function simulateComment() {
  const all = posts();
  const post = pickRandom(all.filter((p) => !p.hidden));
  if (!post) return;

  const actor = pickRandom(simulatedActors(post.authorId));
  if (!actor) return;

  const comment = {
    id: crypto.randomUUID(),
    authorId: actor.id,
    text: pickRandom(COMMENT_TEXTS),
    createdAt: new Date().toISOString(),
  };

  post.comments.push(comment);
  set(KEYS.posts, all);
  publish('comment', actor.id, post.id, { commentId: comment.id });
}

// A random member publishes a new post of a random type (text, announcement, or event).
function simulatePost() {
  const actor = pickRandom(simulatedActors());
  if (!actor) return;

  const type = pickRandom(['text', 'announcement', 'event']);

  const base = {
    id: crypto.randomUUID(),
    authorId: actor.id,
    createdAt: new Date().toISOString(),
    type,
    pinned: false,
    acknowledgements: [],
    likes: [],
    comments: [],
    hidden: false,
    hiddenReason: '',
  };

  let post;
  if (type === 'text') {
    post = { ...base, text: pickRandom(POST_TEXTS) };
  } else if (type === 'announcement') {
    post = { ...base, text: pickRandom(ANNOUNCEMENT_TEXTS) };
  } else {
    const days = 1 + Math.floor(Math.random() * 14);
    const seats = 20 + Math.floor(Math.random() * 61);
    post = {
      ...base,
      text: pickRandom(EVENT_TITLES),
      eventDate: new Date(Date.now() + days * 86400000).toISOString().slice(0, 10),
      eventTime: pickRandom(EVENT_TIMES),
      venue: pickRandom(EVENT_VENUES),
      seats,
      registrations: [],
    };
  }

  set(KEYS.posts, [post, ...posts()]);
  publish('post', actor.id, post.id);
  document.dispatchEvent(new CustomEvent('fe:new-post', { detail: { postId: post.id } }));
}

// A random actor registers for a random event that still has seats left.
function simulateRegistration() {
  const all = posts();
  const openEvents = all.filter(
    (p) => !p.hidden && p.type === 'event' && (p.registrations || []).length < (p.seats || 0)
  );
  const event = pickRandom(openEvents);
  if (!event) return;

  const actor = pickRandom(
    simulatedActors(event.authorId).filter((u) => !(event.registrations || []).includes(u.id))
  );
  if (!actor) return;

  event.registrations = [...(event.registrations || []), actor.id];
  set(KEYS.posts, all);
}

// A random member follows you. Saved to fe_follows first, so it cannot repeat.
function simulateFollow(user) {
  const actor = pickRandom(
    simulatedActors().filter((u) => !(follows()[u.id] || []).includes(user.id))
  );
  if (!actor) return;

  const data = follows();
  data[actor.id] = [...(data[actor.id] || []), user.id];
  set(KEYS.follows, data);

  publish('follow', actor.id, null, { recipientId: user.id });
}

// Picks one random action type and performs it.
function runRandomAction() {
  const user = currentUser();
  const action = pickRandom(['like', 'comment', 'post', 'follow', 'register']);

  if (action === 'like') simulateLike();
  else if (action === 'comment') simulateComment();
  else if (action === 'post') simulatePost();
  else if (action === 'register') simulateRegistration();
  else simulateFollow(user);
}

// Schedules the next action at a random delay between 3 and 8 seconds.
// The next run is scheduled before the action, so an error cannot stop the loop.
function scheduleNext(toggle) {
  const delay = MIN_DELAY_MS + Math.random() * EXTRA_RANDOM_DELAY_MS;

  timer = setTimeout(() => {
    if (!toggle.checked) return;

    scheduleNext(toggle);

    try {
      runRandomAction();
    } catch (error) {
      console.error('Simulator action failed:', error);
    }
  }, delay);
}

// Connects the on/off switch and updates the status text.
export function setupSimulator(toggle, status) {
  toggle.onchange = () => {
    clearTimeout(timer);

    status.textContent = toggle.checked
      ? 'On — activity arrives every 3–8 seconds'
      : 'Paused — switch on to see activity';

    if (toggle.checked) scheduleNext(toggle);
  };
}