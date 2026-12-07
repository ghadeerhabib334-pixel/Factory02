// Shared light/dark theme state, persistence, and cross-tab synchronization.

const STORAGE_KEY = 'chocosort-theme';
const listeners = new Set();

function normalize(value) {
  return value === 'light' ? 'light' : 'dark';
}

export function getTheme() {
  try {
    return normalize(localStorage.getItem(STORAGE_KEY));
  } catch {
    return normalize(document.documentElement.dataset.theme);
  }
}

function applyTheme(theme) {
  const t = normalize(theme);
  document.documentElement.dataset.theme = t;
  return t;
}

export function setTheme(theme) {
  const t = applyTheme(theme);
  try {
    localStorage.setItem(STORAGE_KEY, t);
  } catch {
    // Ignore storage errors in restricted environments.
  }
  for (const cb of listeners) cb(t);
  return t;
}

export function toggleTheme() {
  return setTheme(getTheme() === 'dark' ? 'light' : 'dark');
}

export function onThemeChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function bindThemeToggle(button) {
  const sync = (theme) => {
    const isLight = theme === 'light';
    button.textContent = isLight ? '☾ Dark' : '☀ Light';
    button.title = isLight ? 'Switch to dark mode' : 'Switch to light mode';
    button.setAttribute('aria-pressed', String(isLight));
  };

  const current = applyTheme(getTheme());
  sync(current);
  button.addEventListener('click', () => toggleTheme());
  onThemeChange(sync);
  return current;
}

window.addEventListener('storage', (e) => {
  if (e.key !== STORAGE_KEY) return;
  const t = applyTheme(e.newValue);
  for (const cb of listeners) cb(t);
});
