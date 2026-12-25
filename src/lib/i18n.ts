import { useSyncExternalStore } from 'react';
import { readString, writeString } from './storage.ts';

export type Locale = 'es' | 'en';

const LOCALE_STORAGE_KEY = 'venefit_locale';

const PAGE_TITLES: Record<Locale, string> = {
  es: 'Venefit - Entrenamiento & Rutinas',
  en: 'Venefit - Strength Training & Programs'
};

export interface WeekdayOption {
  id: number;
  short: string;
  full: string;
}

const WEEKDAYS_BY_LOCALE: Record<Locale, readonly WeekdayOption[]> = {
  es: [
    { id: 1, short: 'Lun', full: 'Lunes' },
    { id: 2, short: 'Mar', full: 'Martes' },
    { id: 3, short: 'Mié', full: 'Miércoles' },
    { id: 4, short: 'Jue', full: 'Jueves' },
    { id: 5, short: 'Vie', full: 'Viernes' },
    { id: 6, short: 'Sáb', full: 'Sábado' },
    { id: 0, short: 'Dom', full: 'Domingo' }
  ],
  en: [
    { id: 1, short: 'Mon', full: 'Monday' },
    { id: 2, short: 'Tue', full: 'Tuesday' },
    { id: 3, short: 'Wed', full: 'Wednesday' },
    { id: 4, short: 'Thu', full: 'Thursday' },
    { id: 5, short: 'Fri', full: 'Friday' },
    { id: 6, short: 'Sat', full: 'Saturday' },
    { id: 0, short: 'Sun', full: 'Sunday' }
  ]
};

export function parseLocaleTag(tag: string | null | undefined): Locale | null {
  if (!tag) return null;
  const normalized = tag.trim().toLowerCase();
  if (normalized === 'es' || normalized.startsWith('es-') || normalized.startsWith('es_')) return 'es';
  if (normalized === 'en' || normalized.startsWith('en-') || normalized.startsWith('en_')) return 'en';
  return null;
}

export function detectBrowserLocale(languages?: readonly string[], fallback: Locale = 'en'): Locale {
  if (!languages || languages.length === 0) return fallback;
  for (const tag of languages) {
    const parsed = parseLocaleTag(tag);
    if (parsed) return parsed;
  }
  return fallback;
}

function readQueryLocale(): Locale | null {
  if (typeof window === 'undefined') return null;
  return parseLocaleTag(new URLSearchParams(window.location.search).get('lang'));
}

function readBrowserLanguages(): readonly string[] {
  if (typeof navigator === 'undefined') return [];
  if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
    return navigator.languages;
  }
  return navigator.language ? [navigator.language] : [];
}

function resolveInitialLocale(): Locale {
  const fromQuery = readQueryLocale();
  if (fromQuery) return fromQuery;
  const fromStorage = parseLocaleTag(readString(LOCALE_STORAGE_KEY));
  if (fromStorage) return fromStorage;
  return detectBrowserLocale(readBrowserLanguages(), 'en');
}

function syncDocumentLocale(locale: Locale): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale;
  document.title = PAGE_TITLES[locale];
}

let currentLocale: Locale = resolveInitialLocale();
syncDocumentLocale(currentLocale);

const listeners = new Set<() => void>();

export function getLocale(): Locale {
  return currentLocale;
}

export function setLocale(next: Locale, persist = true): void {
  if (persist) writeString(LOCALE_STORAGE_KEY, next);
  if (next === currentLocale) return;
  currentLocale = next;
  syncDocumentLocale(next);
  for (const listener of listeners) listener();
}

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, getLocale, getLocale);
}

export function pickText(es: string, en: string, locale: Locale = currentLocale): string {
  return locale === 'es' ? es : en;
}

export function useT(): { locale: Locale; t: (es: string, en: string) => string } {
  const locale = useLocale();
  return {
    locale,
    t: (es: string, en: string) => (locale === 'es' ? es : en)
  };
}

export function getIntlLocale(locale: Locale = currentLocale): string {
  return locale === 'es' ? 'es-ES' : 'en-US';
}

const PLURAL_RULES_CACHE = new Map<Locale, Intl.PluralRules>();
const NUMBER_FORMAT_CACHE = new Map<Locale, Intl.NumberFormat>();

function getPluralRules(locale: Locale): Intl.PluralRules {
  let rules = PLURAL_RULES_CACHE.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(getIntlLocale(locale));
    PLURAL_RULES_CACHE.set(locale, rules);
  }
  return rules;
}

export function formatNumber(value: number, locale: Locale = currentLocale): string {
  let fmt = NUMBER_FORMAT_CACHE.get(locale);
  if (!fmt) {
    fmt = new Intl.NumberFormat(getIntlLocale(locale));
    NUMBER_FORMAT_CACHE.set(locale, fmt);
  }
  return fmt.format(value);
}

export function formatPlural(
  count: number,
  forms: { es: readonly [string, string]; en: readonly [string, string] },
  locale: Locale = currentLocale
): string {
  const category = getPluralRules(locale).select(count);
  const [singular, plural] = forms[locale];
  const word = category === 'one' ? singular : plural;
  return `${formatNumber(count, locale)} ${word}`;
}

export function getWeekdayOptions(locale: Locale = currentLocale): readonly WeekdayOption[] {
  return WEEKDAYS_BY_LOCALE[locale];
}

export function getWeekdayLabel(dayId: number, locale: Locale = currentLocale, full = false): string {
  const match = WEEKDAYS_BY_LOCALE[locale].find((d) => d.id === dayId);
  if (!match) return '';
  return full ? match.full : match.short;
}
