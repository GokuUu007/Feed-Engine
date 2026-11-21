import { seedFromFiles, get, KEYS, resetDemo } from './storage.js';
import { setSession } from './session.js';
import { applyTheme, toggleTheme, updateThemeButton } from './ui.js';

await seedFromFiles();
const users = get(KEYS.USERS);
applyTheme();
document.getElementById('theme-btn').addEventListener('click', toggleTheme);
updateThemeButton();
const list = document.getElementById('user-list');

users.forEach(user => {
  const button = document.createElement('button');
  button.className = 'btn btn-outline-secondary text-start';
  button.textContent = `${user.name} (${user.role})`;
  button.addEventListener('click', () => {
    setSession(user.id);
    window.location.href = 'feed.html';
  });
  list.appendChild(button);
});

document.getElementById('reset-btn').addEventListener('click', resetDemo);