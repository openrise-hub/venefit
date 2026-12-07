import { AuthSession, TrainerUser } from '../types';
import { DEMO_TRAINER, DemoSeedMode, initDemoStorage } from './demoData';

const AUTH_SESSION_KEY = 'venefit_auth_session';
const DEV_MODE_KEY = 'venefit_dev_mode';

type AuthListener = (session: AuthSession) => void;
const listeners = new Set<AuthListener>();

function getApiBaseUrl(): string {
  return (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
}

function readCloudSession(): { token: string; trainer: TrainerUser } | null {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'token' in parsed &&
      'user' in parsed &&
      typeof parsed.token === 'string' &&
      parsed.token.length > 0 &&
      typeof parsed.user === 'object' &&
      parsed.user !== null &&
      'id' in parsed.user &&
      typeof parsed.user.id === 'string'
    ) {
      const user = parsed.user as TrainerUser;
      return { token: parsed.token, trainer: user };
    }
    return null;
  } catch {
    return null;
  }
}

function writeCloudSession(session: { token: string; user: TrainerUser } | null): void {
  try {
    if (session) localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(AUTH_SESSION_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

export function getAuthSession(): AuthSession {
  if (localStorage.getItem(DEV_MODE_KEY) === 'true') {
    return { kind: 'preview', trainer: DEMO_TRAINER };
  }
  const cloud = readCloudSession();
  return cloud ? { kind: 'cloud', token: cloud.token, trainer: cloud.trainer } : { kind: 'anonymous' };
}

function notifyAuthChange(): void {
  const session = getAuthSession();
  listeners.forEach((cb) => {
    try {
      cb(session);
    } catch {
      // Isolate listener errors
    }
  });
}

export const isPreviewSession = (): boolean => getAuthSession().kind === 'preview';
export const isTrainerAuthenticated = (): boolean => getAuthSession().kind !== 'anonymous';

export function getCurrentTrainer(): TrainerUser | null {
  const session = getAuthSession();
  return session.kind === 'anonymous' ? null : session.trainer;
}

export function getAuthToken(): string | null {
  const session = getAuthSession();
  return session.kind === 'cloud' ? session.token : null;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const token = getAuthToken();
  if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${getApiBaseUrl()}${path}`, { ...init, headers });
  const payload: unknown = await response.json().catch(() => ({}));

  if (!response.ok) {
    const serverMsg =
      typeof payload === 'object' && payload !== null && 'message' in payload && typeof payload.message === 'string'
        ? payload.message
        : 'No pudimos completar esta acción. Intenta de nuevo.';

    if (response.status === 401 && !isPreviewSession() && !path.startsWith('/api/auth/login')) {
      writeCloudSession(null);
      notifyAuthChange();
    }
    throw new ApiError(serverMsg, response.status);
  }

  return payload as T;
}

export async function loginTrainer(email: string, password: string): Promise<TrainerUser> {
  localStorage.removeItem(DEV_MODE_KEY);
  const res = await apiRequest<{ token: string; user: TrainerUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
  writeCloudSession(res);
  notifyAuthChange();
  return res.user;
}

export async function registerTrainer(email: string, password: string, name: string): Promise<TrainerUser> {
  localStorage.removeItem(DEV_MODE_KEY);
  const res = await apiRequest<{ token: string; user: TrainerUser }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password, name })
  });
  writeCloudSession(res);
  notifyAuthChange();
  return res.user;
}

export function enablePreviewSession(mode: DemoSeedMode = 'populated'): void {
  initDemoStorage(true, mode);
  localStorage.setItem(DEV_MODE_KEY, 'true');
  notifyAuthChange();
}

export function logoutTrainer(): void {
  const session = getAuthSession();
  if (session.kind === 'cloud') {
    fetch(`${getApiBaseUrl()}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.token}` }
    }).catch(() => {});
  }
  localStorage.removeItem(DEV_MODE_KEY);
  localStorage.removeItem('venefit_demo_seed_mode');
  writeCloudSession(null);
  notifyAuthChange();
}

export function subscribeAuthChange(callback: AuthListener): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}
