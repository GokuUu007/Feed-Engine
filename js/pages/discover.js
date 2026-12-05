// pages/discover.js
// Controller for discover.html. Displays a read-only directory of members for finding teammates.

import { seed, users } from '../storage.js';
import { requireUser } from '../session.js';
import { shell, avatar, esc } from '../components.js';

await seed();

const user = requireUser();

function chipRow(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return '<span class="dp-chip is-empty">Not set yet</span>';
  }
  return items.map((item) => `<span class="dp-chip">${esc(item)}</span>`).join('');
}

function memberCard(member) {
  const roleText = `${esc(member.role)}${member.id === user.id ? ' · You' : ''}`;
  const statusText = member.availability ? esc(member.availability) : 'Not set';
  const projectText = member.project
    ? member.project.startsWith('Built')
      ? esc(member.project)
      : `Built: ${esc(member.project)}`
    : 'No project added yet';

  return `<article class="dp-card" data-member-id="${esc(member.id)}">
    <header class="dp-head">
      ${avatar(member)}
      <div class="dp-name">
        <strong>${esc(member.name)}</strong>
        <span class="dp-sub">${roleText}</span>
      </div>
      <span class="dp-status">${statusText}</span>
    </header>
    <section class="dp-section">
      <div class="dp-label">Skills</div>
      <div class="dp-chips">${chipRow(member.skills)}</div>
    </section>
    <section class="dp-section">
      <div class="dp-label">Interests</div>
      <div class="dp-chips">${chipRow(member.interests)}</div>
    </section>
    <p class="dp-project">↗ ${projectText}</p>
    <div class="dp-actions">
      <button type="button" class="dp-btn-primary" disabled title="Coming soon">Invite to Team</button>
      <a class="dp-btn-outline" href="profile.html?id=${encodeURIComponent(member.id)}">View Profile</a>
    </div>
  </article>`;
}

if (user) {
  shell('discover', 'Find Your People');

  document.getElementById('page-content').innerHTML = `
    <p class="dp-intro">Help students find teammates for projects, hackathons and competitions.</p>
    <div class="dp-grid">${users().map(memberCard).join('')}</div>
  `;
}
