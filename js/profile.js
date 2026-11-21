import { seedFromFiles, get, set, KEYS } from './storage.js';
import { requireSession, getCurrentUser, clearSession } from './session.js';
import { publish } from './eventBus.js';
import { initFanout } from './fanout.js';
import { initNotify } from './notify.js';
import { applyTheme, toggleTheme, updateThemeButton } from './ui.js';

await seedFromFiles();
requireSession();

const user = getCurrentUser();
applyTheme();
document.getElementById('theme-btn').addEventListener('click', toggleTheme);
updateThemeButton();
initFanout();
initNotify(user);
document.getElementById('logout-btn').addEventListener('click', () => {
  clearSession();
  window.location.href = 'index.html';
});

const users = get(KEYS.USERS) || [];
const params = new URLSearchParams(location.search);
const profileId = params.get('id') || user.id;
const profileUser = users.find(u => u.id === profileId);
const container = document.getElementById('profile-container');

// fe_follows looks like { "u_ravi": ["u_kabir"] }, meaning Ravi follows Kabir.
function getFollows() {
  return get(KEYS.FOLLOWS) || {};
}

function isFollowing() {
  return (getFollows()[user.id] || []).includes(profileId);
}

function followerCount() {
  return Object.values(getFollows()).filter(list => list.includes(profileId)).length;
}

function followingCount() {
  return (getFollows()[profileId] || []).length;
}

function toggleFollow() {
  const follows = getFollows();
  const mine = follows[user.id] || [];

  if (mine.includes(profileId)) {
    follows[user.id] = mine.filter(id => id !== profileId);
  } else {
    follows[user.id] = [...mine, profileId];
    publish({ type: 'follow', actorId: user.id, targetUserId: profileId });
  }

  set(KEYS.FOLLOWS, follows);
  render();
}

function render() {
  container.innerHTML = '';

  if (!profileUser) {
    container.innerHTML = `<h2>User not found</h2>`;
    return;
  }

  const heading = document.createElement('h2');
  heading.textContent = profileUser.name;

  const role = document.createElement('p');
  role.className = 'text-secondary';
  role.textContent = `${profileUser.role} · ${profileUser.bio}`;

  const counts = document.createElement('p');
  counts.className = 'counter';
  counts.textContent = `${followerCount()} followers · ${followingCount()} following`;

  container.append(heading, role, counts);

  if (profileId !== user.id) {
    const btn = document.createElement('button');
    btn.id = 'follow-btn';
    btn.className = isFollowing() ? 'btn btn-sm btn-outline-secondary' : 'btn btn-sm btn-accent';
    btn.setAttribute('aria-pressed', String(isFollowing()));
    btn.textContent = isFollowing() ? 'Following ✓' : 'Follow';
    btn.addEventListener('click', toggleFollow);
    container.appendChild(btn);
  }
}

render();