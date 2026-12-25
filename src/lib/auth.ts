import type { AuthSession, TrainerUser } from '../types';
import { DEMO_TRAINER, type DemoSeedMode, initDemoStorage } from './demoData';
import { pickText } from './i18n';
import { readJson, readString, writeJson, writeString } from './storage';
import { readStressMode } from './stressFixtures';

const LEGACY_TOKEN_KEY = 'venefit_auth_session';
const PROFILE_KEY = 'venefit_trainer_profile';
const DEV_MODE_KEY = 'venefit_dev_mode';

type AuthListener = (session: AuthSession) => void;
const listeners = new Set<AuthListener>();

// Purge any legacy client-side secret token from localStorage on startup
writeString(LEGACY_TOKEN_KEY, null, 'local');

function getApiBaseUrl(): string {
  return (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
}

function isTrainerUser(val: unknown): val is TrainerUser {
  if (typeof val !== 'object' || val === null) return false;
  const candidate = val as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.length > 0 &&
    typeof candidate.email === 'string' &&
    typeof candidate.name === 'string'
  );
}

function readCachedTrainer(): TrainerUser | null {
  const cached = readJson<unknown>(PROFILE_KEY, null, 'session');
  return isTrainerUser(cached) ? cached : null;
}

function writeCachedTrainer(trainer: TrainerUser | null): void {
  if (trainer) writeJson(PROFILE_KEY, trainer, 'session');
  else writeString(PROFILE_KEY, null, 'session');
}

export function getAuthSession(): AuthSession {
  if (readStressMode()) {
    initDemoStorage(false);
    return { kind: 'preview', trainer: DEMO_TRAINER };
  }
  if (readString(DEV_MODE_KEY) === 'true') {
    return { kind: 'preview', trainer: DEMO_TRAINER };
  }
  const trainer = readCachedTrainer();
  return trainer ? { kind: 'cloud', trainer } : { kind: 'anonymous' };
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

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ApiError';
    this.status = status;
  }
}

function extractErrorMessage(payload: unknown): string {
  if (typeof payload === 'object' && payload !== null && 'message' in payload) {
    const msg = (payload as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.length > 0) return msg;
  }
  return pickText(
    'No pudimos completar esta acción. Intenta de nuevo.',
    'Could not complete this action. Please try again.'
  );
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers,
    credentials: 'same-origin'
  });
  const payload: unknown = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && !isPreviewSession() && !path.startsWith('/api/auth/')) {
      writeCachedTrainer(null);
      notifyAuthChange();
    }
    throw new ApiError(extractErrorMessage(payload), response.status);
  }
  return payload as T;
}

export async function restoreCloudSession(): Promise<AuthSession> {
  if (isPreviewSession()) return getAuthSession();
  try {
    const { user } = await apiRequest<{ user: TrainerUser }>('/api/auth/me');
    if (isTrainerUser(user)) {
      writeCachedTrainer(user);
      notifyAuthChange();
    }
  } catch (error) {
    if (error instanceof ApiError && error.status === 401 && readCachedTrainer()) {
      writeCachedTrainer(null);
      notifyAuthChange();
    }
  }
  return getAuthSession();
}

export async function loginTrainer(email: string, password: string): Promise<TrainerUser> {
  writeString(DEV_MODE_KEY, null);
  const { user } = await apiRequest<{ user: TrainerUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
  writeCachedTrainer(user);
  notifyAuthChange();
  return user;
}

export async function registerTrainer(email: string, password: string, name: string): Promise<TrainerUser> {
  writeString(DEV_MODE_KEY, null);
  const { user } = await apiRequest<{ user: TrainerUser }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password, name })
  });
  writeCachedTrainer(user);
  notifyAuthChange();
  return user;
}

export function enablePreviewSession(mode: DemoSeedMode = 'populated'): void {
  initDemoStorage(true, mode);
  writeString(DEV_MODE_KEY, 'true');
  notifyAuthChange();
}

export function logoutTrainer(): void {
  if (getAuthSession().kind === 'cloud') {
    fetch(`${getApiBaseUrl()}/api/auth/logout`, {
      method: 'POST',
      credentials: 'same-origin'
    }).catch(() => {});
  }
  writeString(DEV_MODE_KEY, null);
  writeString('venefit_demo_seed_mode', null);
  writeCachedTrainer(null);
  notifyAuthChange();
}

export function subscribeAuthChange(callback: AuthListener): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}
