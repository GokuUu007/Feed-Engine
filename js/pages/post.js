// pages/post.js
// Controller for post.html. Shows one post with its comments,
// lets the user add a comment, and highlights a comment opened from a notification.

import { seed, posts, users, KEYS, set } from '../storage.js';
import { requireUser, currentUser } from '../session.js';
import {
  shell,
  postCard,
  bindPostActions,
  syncPostCard,
  avatar,
  esc,
  ago,
} from '../components.js';
import { publish } from '../fanout.js';

// Load demo data first, so the post can be found.
await seed();

const user = requireUser();

if (user) {
  shell('', 'Post');

  const params = new URLSearchParams(location.search);
  const postId = params.get('id');
  const highlightedCommentId = params.get('comment');
  const post = posts().find((p) => p.id === postId);

  const root = document.getElementById('page-content');

  // Hidden posts are visible only to moderators.
  const canSee = post && (!post.hidden || user.role === 'Moderator');

  if (!canSee) {
    root.innerHTML = '<div class="empty-state"><h2>This post isn’t available</h2></div>';
  } else {
    root.innerHTML = `<ul class="post-list"><li>${postCard(post)}</li></ul>
      <section class="side-card">
        <h2 class="page-title">Comments</h2>
        <div id="comments"></div>
        <form class="comment-box" id="comment-form">
          <input aria-label="Write a comment" maxlength="280" placeholder="Add a thoughtful comment…" required>
          <button type="submit" class="btn-primary">Comment</button>
        </form>
      </section>`;

    bindPostActions(root);

    const commentsBox = root.querySelector('#comments');

    // Builds the HTML for one comment.
    function commentMarkup(comment) {
      const author = users().find((person) => person.id === comment.authorId);
      const highlight = highlightedCommentId === comment.id ? 'comment-highlight' : '';

      return `<div class="comment ${highlight}" id="${esc(comment.id)}">${avatar(author)}<div class="comment-text"><strong>${esc(author.name)}</strong> <span class="post-time">${ago(comment.createdAt)}</span><br>${esc(comment.text)}</div></div>`;
    }

    const noCommentsText = '<p class="sub-title">No comments yet. Be the first.</p>';

    // Draws the full comment list.
    function drawComments() {
      const current = posts().find((item) => item.id === postId);
      commentsBox.innerHTML = current.comments.length
        ? current.comments.map(commentMarkup).join('')
        : noCommentsText;
    }

    // Adds new comments and removes deleted ones, without redrawing the rest.
    function syncComments() {
      const current = posts().find((item) => item.id === postId);
      if (!current) return;

      const currentIds = new Set(current.comments.map((comment) => comment.id));

      commentsBox.querySelectorAll('.comment').forEach((element) => {
        if (!currentIds.has(element.id)) element.remove();
      });

      if (!current.comments.length) {
        commentsBox.innerHTML = noCommentsText;
        return;
      }

      commentsBox.querySelector('.sub-title')?.remove();

      const shownIds = new Set(
        [...commentsBox.querySelectorAll('.comment')].map((element) => element.id)
      );

      current.comments
        .filter((comment) => !shownIds.has(comment.id))
        .forEach((comment) =>
          commentsBox.insertAdjacentHTML('beforeend', commentMarkup(comment))
        );
    }

    drawComments();

    // Refresh the post card and comments when the stored posts change.
    window.addEventListener('fe:change', (event) => {
      if (event.detail === KEYS.posts) {
        syncPostCard(postId);
        syncComments();
      }
    });

    // Save a new comment, publish the event, and show it.
    root.querySelector('#comment-form').onsubmit = (e) => {
      e.preventDefault();

      const field = e.currentTarget.querySelector('input');
      const all = posts();
      const current = all.find((item) => item.id === postId);
      const text = field.value.trim();

      if (!text || !current) return;

      const comment = {
        id: crypto.randomUUID(),
        authorId: currentUser().id,
        text,
        createdAt: new Date().toISOString(),
      };

      current.comments.push(comment);
      set(KEYS.posts, all);
      publish('comment', user.id, postId, { commentId: comment.id });

      syncComments();
      field.value = '';
      field.focus();
    };
  }
}