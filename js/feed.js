// feed.js
// Shared feed logic for the home feed and profile pages.
// Handles filters, paging (10 posts at a time), infinite scroll,
// and keeping the list in sync when posts or follows change.

import { posts, follows, KEYS, users } from './storage.js';
import { currentUser } from './session.js';
import {
  postCard,
  bindPostActions,
  postComposer,
  setupComposer,
  esc,
} from './components.js';

const PAGE_SIZE = 10;

// Builds the feed inside container.
// Pass a profileId to show only that member's posts (no composer or filters).
export function renderFeed(container, { profileId = null } = {}) {
  const user = currentUser();
  const query = new URLSearchParams(location.search);
  const tag = query.get('tag') || '';
  const search = query.get('q') || '';
  const followingOnly = query.get('following') === '1';

  let busy = false;
  let activeSearch = search;
  let activeFollowingOnly = followingOnly;

  // Returns true if a post should be shown with the current filters.
  function matchesFilters(post) {
    if (post.hidden) return false;
    if (profileId && post.authorId !== profileId) return false;

    const text = post.text.toLowerCase();
    if (tag && !text.includes(tag.toLowerCase())) return false;
    if (activeSearch && !text.includes(activeSearch.toLowerCase())) return false;

    if (activeFollowingOnly) {
      const following = follows()[user.id] || [];
      if (!following.includes(post.authorId)) return false;
    }

    return true;
  }

  // Returns all visible posts, pinned first, then newest first.
  function visiblePosts() {
    return posts()
      .filter(matchesFilters)
      .sort((a, b) => {
        const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
        if (pinDiff !== 0) return pinDiff;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
  }

  // Saves the current filters to the URL without reloading the page.
  function saveFiltersToUrl() {
    const queryText = query.toString();
    const path = location.pathname;
    history.replaceState(null, '', queryText ? `${path}?${queryText}` : path);
  }

  // Header: composer, filters, and search. Only on the home feed.
  const header = document.createElement('div');
  if (!profileId) {
    const firstName = user.name.split(' ')[0];

    const allPosts = posts();
    let heroPost = allPosts.find((p) => !p.hidden && Boolean(p.pinned));
    let heroTag = 'Pinned';

    if (!heroPost) {
      const eventPosts = allPosts
        .filter((p) => !p.hidden && p.type === 'event')
        .sort((a, b) => (b.likes?.length || 0) - (a.likes?.length || 0));

      if (eventPosts.length > 0) {
        heroPost = eventPosts[0];
        heroTag = 'Featured';
      }
    }

    let heroHtml = '';
    if (heroPost) {
      const firstLine = (heroPost.text || '').split('\n')[0].trim();
      const rawTitle = firstLine.length > 60 ? firstLine.slice(0, 60) + '…' : firstLine;
      const title = esc(rawTitle);
      const author = users().find((u) => u.id === heroPost.authorId) || { name: 'Unknown' };
      const likesCount = (heroPost.likes || []).length;
      const authorFirstName = esc(author.name.split(' ')[0]);
      let meta;
      if (heroTag === 'Pinned') {
        meta = `Pinned by ${authorFirstName} · ${likesCount} likes`;
      } else {
        const eventDateStr = heroPost.eventDate
          ? new Date(heroPost.eventDate + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
          : '';
        const venuePart = heroPost.venue ? ` · ${esc(heroPost.venue)}` : '';
        meta = `Event on ${esc(eventDateStr)}${venuePart}`;
      }

      let ctaHtml = '';
      if (heroTag === 'Featured' && heroPost.type === 'event') {
        const registrations = Array.isArray(heroPost.registrations) ? heroPost.registrations : [];
        const seatsLeft = Number(heroPost.seats || 0) - registrations.length;
        const isRegistered = Boolean(user && registrations.includes(user.id));
        if (isRegistered) {
          ctaHtml = '<span class="hero-cta is-done">Registered ✓</span>';
        } else if (seatsLeft > 0) {
          ctaHtml = `<a class="btn-primary hero-cta" href="post.html?id=${encodeURIComponent(heroPost.id)}">Register Now →</a>`;
        }
      }

      heroHtml = `<section class="hero" aria-label="${heroTag === 'Pinned' ? 'Pinned highlight' : 'Featured highlight'}"><div class="hero-media" aria-hidden="true" style="background-image: url('img/hero.jpg')"></div><div class="hero-body"><span class="hero-tag">${heroTag}</span><h2 class="hero-title">${title}</h2><p class="hero-meta">${meta}</p>${ctaHtml}</div></section>`;
    }

    header.innerHTML = `<div class="greeting"><p class="greeting-hello">Hey ${esc(firstName)},</p><h2 class="greeting-title">What's happening<br><span class="accent">on campus?</span></h2><p class="greeting-sub">Stay updated. Stay connected.</p></div>${heroHtml}${postComposer()}
      <div class="post-filter">
        <button type="button" class="filter-chip ${followingOnly ? 'active' : ''}" id="following-filter">Following only</button>
        <form id="search-form" style="display:flex;gap:5px;margin-left:auto">
          <input aria-label="Search posts" name="q" value="${esc(search)}" placeholder="Search posts" style="width:112px;border:1px solid #e7e9f0;border-radius:18px;padding:6px 9px;font-size:11px">
          <button type="submit" class="filter-chip">Search</button>
        </form>
      </div>
      <div id="follow-info" class="sub-title"></div>`;

    container.append(header);
    setupComposer(header.querySelector('#composer'));

    const followingButton = header.querySelector('#following-filter');
    followingButton.onclick = () => {
      activeFollowingOnly = !activeFollowingOnly;
      followingButton.classList.toggle('active', activeFollowingOnly);

      if (activeFollowingOnly) query.set('following', '1');
      else query.delete('following');

      saveFiltersToUrl();
      reconcile();
    };

    header.querySelector('#search-form').onsubmit = (e) => {
      e.preventDefault();
      activeSearch = String(new FormData(e.currentTarget).get('q') || '').trim();

      if (activeSearch) query.set('q', activeSearch);
      else query.delete('q');

      saveFiltersToUrl();
      reconcile();
    };
  }

  // The list of posts.
  const list = document.createElement('ul');
  list.className = 'post-list';
  list.setAttribute('role', 'feed');
  list.setAttribute('aria-label', 'Home feed');
  container.append(list);

  // Keyboard-friendly fallback for infinite scroll.
  const loadButton = document.createElement('button');
  loadButton.className = 'load-more';
  loadButton.type = 'button';
  loadButton.textContent = 'Load more';
  container.append(loadButton);

  const endNote = document.createElement('div');
  endNote.className = 'end-note';
  container.append(endNote);

  // Updates the count text, the "Load more" button, and the end message.
  function updateStatus() {
    const count = visiblePosts().length;

    const info = header.querySelector('#follow-info');
    if (info) {
      info.textContent = activeFollowingOnly
        ? `Showing ${count} posts from people you follow`
        : '';
    }

    loadButton.hidden = list.children.length >= count;
    endNote.textContent = loadButton.hidden ? 'You’re all caught up ✓' : '';

    if (!count && !profileId) {
      endNote.textContent = 'Your feed is quiet. Follow someone or write the first post!';
    }
  }

  // Adds the next page of posts that are not on the page yet.
  function appendNextPage() {
    if (busy) return;
    busy = true;
    loadButton.textContent = 'Loading…';

    const renderedIds = new Set(
      [...list.querySelectorAll('[data-post-id]')].map((card) => card.dataset.postId)
    );

    const nextPosts = visiblePosts()
      .filter((post) => !renderedIds.has(post.id))
      .slice(0, PAGE_SIZE);

    nextPosts.forEach((post) => {
      const item = document.createElement('li');
      item.innerHTML = postCard(post);
      list.append(item);
      bindPostActions(item);
    });

    busy = false;
    loadButton.textContent = 'Load more';
    updateStatus();
  }

  loadButton.onclick = appendNextPage;
  appendNextPage();

  // Invisible marker at the bottom. When it scrolls into view, load the next page.
  const sentinel = document.createElement('div');
  sentinel.setAttribute('aria-hidden', 'true');
  container.append(sentinel);

  // Brings the list in line with the data: updates changed cards,
  // removes cards that no longer match, and adds newer posts at the top.
  function reconcile() {
    const visible = visiblePosts();
    const visibleById = new Map(visible.map((post) => [post.id, post]));

    [...list.querySelectorAll('[data-post-id]')].forEach((card) => {
      const post = visibleById.get(card.dataset.postId);

      if (!post) {
        (card.closest('li') || card).remove();
        return;
      }

      const template = document.createElement('template');
      template.innerHTML = postCard(post);
      const updated = template.content.firstElementChild;

      if (card.outerHTML !== updated.outerHTML) {
        card.replaceWith(updated);
        bindPostActions(updated);
      }
    });

    const renderedIds = new Set(
      [...list.querySelectorAll('[data-post-id]')].map((card) => card.dataset.postId)
    );
    const limit = Math.max(PAGE_SIZE, list.children.length);
    const missing = visible.slice(0, limit).filter((post) => !renderedIds.has(post.id));

    // Add from the oldest to the newest so the newest ends up at the top.
    for (let index = missing.length - 1; index >= 0; index--) {
      const item = document.createElement('li');
      item.innerHTML = postCard(missing[index]);
      list.prepend(item);
      bindPostActions(item);
    }

    updateStatus();
  }

  // Load the next page when the sentinel is near the bottom of the screen.
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting && !loadButton.hidden) appendNextPage();
    },
    { rootMargin: '240px' }
  );
  observer.observe(sentinel);

  // Refresh when posts or follows change anywhere on the page.
  window.addEventListener('fe:change', (event) => {
    if (event.detail === KEYS.posts || event.detail === KEYS.follows) reconcile();
  });
}