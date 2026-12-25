import type { Locale } from './i18n.ts';

export interface DemoSeedMeta {
  date: string;
  locale: Locale;
  dirty: boolean;
}

export function shouldRefreshDemoSeed(
  meta: DemoSeedMeta | null,
  todayStr: string,
  locale: Locale
): boolean {
  if (!meta) return true;
  if (meta.dirty) return false;
  return meta.date !== todayStr || meta.locale !== locale;
}
