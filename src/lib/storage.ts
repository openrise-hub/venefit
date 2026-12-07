function getStorage(area: 'local' | 'session'): Storage | null {
  try {
    return area === 'local' ? globalThis.localStorage : globalThis.sessionStorage;
  } catch {
    return null;
  }
}

export function readString(key: string, area: 'local' | 'session' = 'local'): string | null {
  try {
    return getStorage(area)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function writeString(key: string, value: string | null, area: 'local' | 'session' = 'local'): void {
  try {
    const store = getStorage(area);
    if (!store) return;
    if (value === null) store.removeItem(key);
    else store.setItem(key, value);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function readJson<T>(key: string, fallback: T, area: 'local' | 'session' = 'local'): T {
  const raw = readString(key, area);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJson<T>(key: string, value: T, area: 'local' | 'session' = 'local'): void {
  writeString(key, JSON.stringify(value), area);
}
