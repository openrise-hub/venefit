export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'venefit_theme';

export function getThemePreference(): ThemePreference {
  const saved = localStorage.getItem(STORAGE_KEY) as ThemePreference | null;
  if (saved === 'light' || saved === 'dark' || saved === 'system') {
    return saved;
  }
  return 'system';
}

export function applyTheme(pref: ThemePreference = getThemePreference()) {
  const root = document.documentElement;
  const isDark =
    pref === 'dark' ||
    (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  if (isDark) {
    root.classList.add('dark');
    root.classList.remove('light');
    root.setAttribute('data-theme', 'dark');
  } else {
    root.classList.add('light');
    root.classList.remove('dark');
    root.setAttribute('data-theme', 'light');
  }

  // Update browser chrome theme-color dynamically for both media and standalone tags
  const themeColorHex = isDark ? '#09090b' : '#f8fafc';
  const metaTags = document.querySelectorAll('meta[name="theme-color"]');
  if (pref === 'system') {
    metaTags.forEach((tag) => {
      const media = tag.getAttribute('media');
      if (media?.includes('dark')) tag.setAttribute('content', '#09090b');
      else if (media?.includes('light')) tag.setAttribute('content', '#f8fafc');
    });
  } else {
    metaTags.forEach((tag) => {
      tag.setAttribute('content', themeColorHex);
    });
  }
}

export function setThemePreference(pref: ThemePreference) {
  localStorage.setItem(STORAGE_KEY, pref);
  applyTheme(pref);
}

export function initTheme() {
  applyTheme();

  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  mediaQuery.addEventListener('change', () => {
    if (getThemePreference() === 'system') {
      applyTheme('system');
    }
  });
}
