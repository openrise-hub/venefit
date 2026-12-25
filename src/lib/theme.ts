import type { Locale } from './i18n';
import { readString, writeString } from './storage';

export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'venefit_theme';

const THEME_LABELS_BY_LOCALE: Record<Locale, Record<ThemePreference, string>> = {
  es: {
    system: 'Sistema',
    dark: 'Oscuro',
    light: 'Claro'
  },
  en: {
    system: 'System',
    dark: 'Dark',
    light: 'Light'
  }
};

export function getThemeLabel(pref: ThemePreference, locale: Locale): string {
  return THEME_LABELS_BY_LOCALE[locale][pref];
}

function isSystemDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function cycleThemePreference(current: ThemePreference): ThemePreference {
  const sysDark = isSystemDark();
  let next: ThemePreference;
  if (current === 'system') {
    next = sysDark ? 'light' : 'dark';
  } else if (current === 'light') {
    next = sysDark ? 'dark' : 'system';
  } else {
    next = sysDark ? 'system' : 'light';
  }
  setThemePreference(next);
  return next;
}

export function getThemePreference(): ThemePreference {
  const saved = readString(STORAGE_KEY);
  if (saved === 'light' || saved === 'dark' || saved === 'system') {
    return saved;
  }
  return 'system';
}

export function applyTheme(pref: ThemePreference = getThemePreference()): void {
  const root = document.documentElement;
  const isDark =
    pref === 'dark' ||
    (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  root.classList.toggle('dark', isDark);
  root.classList.toggle('light', !isDark);
  root.setAttribute('data-theme', isDark ? 'dark' : 'light');
  root.style.colorScheme = isDark ? 'dark' : 'light';

  const themeColorHex = isDark ? '#09090b' : '#f8fafc';
  const metaTags = document.querySelectorAll('meta[name="theme-color"]');
  if (pref === 'system') {
    metaTags.forEach((tag) => {
      const media = tag.getAttribute('media');
      if (media?.includes('dark')) tag.setAttribute('content', '#09090b');
      else if (media?.includes('light')) tag.setAttribute('content', '#f8fafc');
    });
    return;
  }
  metaTags.forEach((tag) => {
    tag.setAttribute('content', themeColorHex);
  });
}

export function setThemePreference(pref: ThemePreference): void {
  writeString(STORAGE_KEY, pref);
  applyTheme(pref);
}

export function initTheme(): void {
  applyTheme();
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  mediaQuery.addEventListener('change', () => {
    if (getThemePreference() === 'system') {
      applyTheme('system');
    }
  });
}
