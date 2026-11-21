// Two-letter initials for an avatar tile, e.g. "Kabir Shah" -> "KS".
export function initials(name) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(word => word[0])
    .join('')
    .toUpperCase();
}

// A circular tile with initials. Pass small = true for lists.
export function makeAvatar(user, small = false) {
  const el = document.createElement('span');
  el.className = small ? 'avatar avatar-sm' : 'avatar';
  el.setAttribute('aria-hidden', 'true');
  el.textContent = user ? initials(user.name) : '?';
  return el;
}

// "2h ago", "5m ago", "3d ago".
export function timeAgo(iso) {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
// Apply the saved theme, or dark by default.
const THEME_KEY = 'fe_theme';

export function applyTheme() {
  const saved = localStorage.getItem(THEME_KEY) || 'dark';
  document.documentElement.setAttribute('data-theme', saved === 'light' ? 'light' : 'dark');
  // Dark is the default, so we only need the attribute for light.
  if (saved !== 'light') document.documentElement.removeAttribute('data-theme');
}

// Switch between dark and light, and remember the choice.
export function toggleTheme() {
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  localStorage.setItem(THEME_KEY, isLight ? 'dark' : 'light');
  applyTheme();
  updateThemeButton();
}

export function updateThemeButton() {
  const btn = document.getElementById('theme-btn');
  if (!btn) return;
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  btn.textContent = isLight ? '🌙 Dark' : '☀️ Light';
  btn.setAttribute('aria-label', isLight ? 'Switch to dark mode' : 'Switch to light mode');
}