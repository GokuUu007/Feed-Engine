import { get, set, KEYS } from './storage.js';
import { publish } from './eventBus.js';

let timerId = null;
let paused = false;

const COMMENTS = ['Nice one!', 'Totally agree.', 'Thanks for sharing!', 'Love this.', 'Same here.'];
const POST_TEXTS = ['Anyone free to pair program later?', 'Finished a side project today.', 'Hot take: docs are code too. #codingclub'];

function randomItem(list) {
  return list[Math.floor(Math.random() * list.length)];
}

// Pick a random user and a random visible post for the simulated action.
function pickActor() {
  const users = get(KEYS.USERS) || [];
  return randomItem(users);
}

function pickPost() {
  const posts = (get(KEYS.POSTS) || []).filter(p => !p.hidden);
  return posts.length ? randomItem(posts) : null;
}

function doLike() {
  const actor = pickActor();
  const post = pickPost();
  if (!post) return;

  const posts = get(KEYS.POSTS) || [];
  const target = posts.find(p => p.id === post.id);
  if (!target || target.likes.includes(actor.id)) return;

  target.likes.push(actor.id);
  set(KEYS.POSTS, posts);
  publish({ type: 'like', actorId: actor.id, postId: target.id, postAuthorId: target.authorId });
}

function doComment() {
  const actor = pickActor();
  const post = pickPost();
  if (!post) return;

  const posts = get(KEYS.POSTS) || [];
  const target = posts.find(p => p.id === post.id);
  const comment = {
    id: 'c_sim_' + Date.now(),
    authorId: actor.id,
    text: randomItem(COMMENTS),
    createdAt: new Date().toISOString()
  };
  target.comments.push(comment);
  set(KEYS.POSTS, posts);
  publish({ type: 'comment', actorId: actor.id, postId: target.id, postAuthorId: target.authorId, commentId: comment.id, commentText: comment.text });
}

function doPost() {
  const actor = pickActor();
  const posts = get(KEYS.POSTS) || [];
  const post = {
    id: 'p_sim_' + Date.now(),
    authorId: actor.id,
    text: randomItem(POST_TEXTS),
    createdAt: new Date().toISOString(),
    likes: [],
    comments: [],
    hidden: false,
    hiddenReason: null
  };
  posts.unshift(post);
  set(KEYS.POSTS, posts);
  publish({ type: 'post', actorId: actor.id, postId: post.id, text: post.text });
}

function doFollow() {
  const actor = pickActor();
  const users = get(KEYS.USERS) || [];
  const others = users.filter(u => u.id !== actor.id);
  if (!others.length) return;
  const target = randomItem(others);

  const follows = get(KEYS.FOLLOWS) || {};
  const mine = follows[actor.id] || [];
  if (mine.includes(target.id)) return;

  follows[actor.id] = [...mine, target.id];
  set(KEYS.FOLLOWS, follows);
  publish({ type: 'follow', actorId: actor.id, targetUserId: target.id });
}

function step() {
  if (!paused) {
    randomItem([doLike, doLike, doComment, doPost, doFollow])();
  }
  schedule();
}

function schedule() {
  const delay = 3000 + Math.random() * 5000; // 3 to 8 seconds
  timerId = setTimeout(step, delay);
}

export function startSimulator() {
  if (timerId !== null) return;
  paused = false;
  schedule();
}

export function stopSimulator() {
  clearTimeout(timerId);
  timerId = null;
}

export function setPaused(value) {
  paused = value;
}