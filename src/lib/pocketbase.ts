import { TrainerUser } from '../types';
import { DEMO_TRAINER, initDemoStorage, DemoSeedMode } from './demoData';

const AUTH_SESSION_KEY = 'venefit_auth_session';
const DEV_MODE_KEY = 'venefit_dev_mode';

interface StoredSession {
  token: string;
  user: TrainerUser;
}

type AuthListener = (token: string, model: TrainerUser | null) => void;
const listeners = new Set<AuthListener>();

function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_URL || '';
  return configured.replace(/\/+$/, '');
}

function readStoredSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (parsed && typeof parsed.token === 'string' && parsed.token && parsed.user && parsed.user.id) {
      return { token: parsed.token, user: parsed.user };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredSession(session: StoredSession | null): void {
  try {
    if (session) {
      localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(AUTH_SESSION_KEY);
    }
  } catch {
    // Ignore storage quota or private mode errors
  }
}

function notifyAuthChange(): void {
  const token = isDevSession() ? 'dev-token' : getAuthToken() || '';
  const user = getCurrentTrainer();
  listeners.forEach((cb) => {
    try {
      cb(token, user);
    } catch {
      // Isolate listener errors
    }
  });
}

export function getAuthToken(): string | null {
  const session = readStoredSession();
  return session?.token || null;
}

export class ApiError extends Error {
  status: number;
  data: { message?: string };

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = { message };
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const token = getAuthToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers
  });

  const payload = await response.json().catch(() => ({} as Record<string, any>));

  if (!response.ok) {
    const message =
      (payload && typeof payload.message === 'string' && payload.message) ||
      'No pudimos completar esta acción. Intenta de nuevo.';

    if (response.status === 401 && !isDevSession() && !path.startsWith('/api/auth/login')) {
      writeStoredSession(null);
      notifyAuthChange();
    }

    throw new ApiError(message, response.status);
  }

  return payload as T;
}

export function getCurrentTrainer(): TrainerUser | null {
  if (isDevSession()) {
    return DEMO_TRAINER;
  }
  const session = readStoredSession();
  return session ? session.user : null;
}

export function isTrainerAuthenticated(): boolean {
  if (isDevSession()) return true;
  return Boolean(readStoredSession());
}

export async function loginTrainer(email: string, pass: string) {
  localStorage.removeItem(DEV_MODE_KEY);
  const res = await apiRequest<{ token: string; user: TrainerUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password: pass })
  });
  writeStoredSession({ token: res.token, user: res.user });
  notifyAuthChange();
  return res;
}

export async function registerTrainer(email: string, pass: string, name: string) {
  localStorage.removeItem(DEV_MODE_KEY);
  const res = await apiRequest<{ token: string; user: TrainerUser }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password: pass, name })
  });
  writeStoredSession({ token: res.token, user: res.user });
  notifyAuthChange();
  return res.user;
}

export function isDevSession(): boolean {
  return localStorage.getItem(DEV_MODE_KEY) === 'true';
}

export function enableDevSession(mode: DemoSeedMode = 'populated') {
  initDemoStorage(true, mode);
  localStorage.setItem(DEV_MODE_KEY, 'true');
  notifyAuthChange();
}

export function logoutTrainer() {
  const token = getAuthToken();
  if (token && !isDevSession()) {
    fetch(`${getApiBaseUrl()}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    }).catch(() => {});
  }
  localStorage.removeItem(DEV_MODE_KEY);
  localStorage.removeItem('venefit_demo_seed_mode');
  writeStoredSession(null);
  notifyAuthChange();
}

export function subscribeAuthChange(callback: AuthListener) {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}
