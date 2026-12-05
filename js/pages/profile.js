// pages/profile.js
// Controller for profile.html. Shows one member's header and their posts.
// With no ?id= in the URL, shows the logged-in user's own profile.

import { seed, users, posts, follows, set, KEYS } from '../storage.js';
import { requireUser } from '../session.js';
import { shell, avatar, esc, toast } from '../components.js';
import { renderFeed } from '../feed.js';

const AVAILABILITY_OPTIONS = ['Available Now', 'Available This Week', 'Busy'];

function renderProfileExtras(u) {
  const metaParts = [u.year, u.availability].filter((v) => typeof v === 'string' && v.trim());
  const metaHtml = metaParts.length ? `<p>${metaParts.map(esc).join(' · ')}</p>` : '';

  const skills = Array.isArray(u.skills) ? u.skills.filter((s) => String(s).trim()) : [];
  const skillsHtml = skills.length
    ? `<div>${skills.map((s) => `<span class="pe-chip">${esc(s)}</span>`).join('')}</div>`
    : '';

  const interests = Array.isArray(u.interests) ? u.interests.filter((i) => String(i).trim()) : [];
  const interestsHtml = interests.length
    ? `<div>${interests.map((i) => `<span class="pe-chip">${esc(i)}</span>`).join('')}</div>`
    : '';

  const projectHtml =
    typeof u.project === 'string' && u.project.trim() ? `<p>${esc(u.project)}</p>` : '';

  return `${metaHtml}${skillsHtml}${interestsHtml}${projectHtml}`;
}

function parseList(raw, maxItems) {
  return String(raw || '')
    .split(',')
    .map((item) => item.trim().slice(0, 24))
    .filter(Boolean)
    .slice(0, maxItems);
}

// Load demo data first.
await seed();

const user = requireUser();

if (user) {
  shell('profile', 'Profile');

  const params = new URLSearchParams(location.search);
  const profileId = params.get('id') || user.id;
  const profileUser = users().find((u) => u.id === profileId) || user;
  const isOwnProfile = profileId === user.id;

  const postCount = posts().filter((p) => !p.hidden && p.authorId === profileId).length;
  const followingCount = (follows()[profileId] || []).length;

  const roleClass =
    profileUser.role === 'Moderator' ? 'moderator' : profileUser.role === 'Club Lead' ? 'lead' : '';

  const editorHtml = isOwnProfile
    ? `<section class="pe-panel">
        <h2 class="pe-title">Edit my profile</h2>
        <form id="profile-edit-form" class="pe-form">
          <label>
            Year
            <input name="year" maxlength="20" value="${esc(profileUser.year || '')}">
          </label>
          <label>
            Availability
            <select name="availability">
              ${AVAILABILITY_OPTIONS.map(
                (opt) =>
                  `<option value="${opt}" ${profileUser.availability === opt ? 'selected' : ''}>${opt}</option>`
              ).join('')}
            </select>
          </label>
          <label>
            Bio
            <textarea name="bio" maxlength="140" rows="2">${esc(profileUser.bio || '')}</textarea>
          </label>
          <label>
            Skills
            <input name="skills" maxlength="200" value="${esc(Array.isArray(profileUser.skills) ? profileUser.skills.join(', ') : '')}">
            <span class="pe-hint">Separate with commas, up to 6.</span>
          </label>
          <label>
            Interests
            <input name="interests" maxlength="200" value="${esc(Array.isArray(profileUser.interests) ? profileUser.interests.join(', ') : '')}">
            <span class="pe-hint">Separate with commas, up to 4.</span>
          </label>
          <label>
            Project
            <input name="project" maxlength="80" value="${esc(profileUser.project || '')}">
          </label>
          <button type="submit" class="btn-primary">Save profile</button>
        </form>
      </section>`
    : '';

  document.getElementById('page-content').innerHTML = `<section class="profile-hero">
      ${avatar(profileUser, true)}
      <div>
        <h2>${esc(profileUser.name)}</h2>
        <span class="role-badge ${roleClass}">${esc(profileUser.role)}</span>
        <p>${esc(profileUser.description)}</p>
        <div id="profile-extras">${renderProfileExtras(profileUser)}</div>
        <div class="stats">
          <span><strong>${postCount}</strong> posts</span>
          <span><strong data-following-count>${followingCount}</strong> following</span>
        </div>
      </div>
    </section>
    ${editorHtml}
    <div id="profile-feed"></div>`;

  renderFeed(document.getElementById('profile-feed'), { profileId });

  // Keep the following count up to date when you follow or unfollow someone.
  if (isOwnProfile) {
    const form = document.getElementById('profile-edit-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();

        const data = new FormData(form);
        const year = String(data.get('year') || '').trim();
        const rawAvailability = String(data.get('availability') || '').trim();
        const availability = AVAILABILITY_OPTIONS.includes(rawAvailability)
          ? rawAvailability
          : 'Available This Week';
        const bio = String(data.get('bio') || '').trim();
        const skills = parseList(data.get('skills'), 6);
        const interests = parseList(data.get('interests'), 4);
        const project = String(data.get('project') || '').trim();

        const allUsers = users();
        const currentRecord = allUsers.find((u) => u.id === user.id) || profileUser;
        const updatedUser = {
          ...currentRecord,
          year,
          availability,
          bio,
          skills,
          interests,
          project,
        };

        const updatedList = allUsers.map((u) => (u.id === user.id ? updatedUser : u));
        set(KEYS.users, updatedList);

        const extrasEl = document.getElementById('profile-extras');
        if (extrasEl) {
          extrasEl.innerHTML = renderProfileExtras(updatedUser);
        }

        toast({ text: 'Profile saved' });
      });
    }

    document.addEventListener('fe:follow-change', () => {
      const countElement = document.querySelector('[data-following-count]');
      if (countElement) {
        countElement.textContent = (follows()[user.id] || []).length;
      }
    });
  }
}