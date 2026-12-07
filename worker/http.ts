import type { Result } from '../shared/domain.ts';

export const SESSION_COOKIE_NAME = 'venefit_session';
const SESSION_MAX_AGE_SEC = 30 * 86_400;

export function json(data: unknown, status = 200, extraHeaders?: HeadersInit): Response {
  const headers = new Headers(extraHeaders);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  return Response.json(data, { status, headers });
}

export function buildSessionCookie(rawToken: string, isSecure: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${rawToken}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${SESSION_MAX_AGE_SEC}`
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

export function clearSessionCookie(isSecure: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0'
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

export async function parseJsonBody(request: Request): Promise<Result<Record<string, unknown>, Response>> {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return { ok: false, error: json({ message: 'Cuerpo JSON inválido.' }, 400) };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: json({ message: 'Se esperaba un objeto JSON.' }, 400) };
  }
  return { ok: true, value: parsed as Record<string, unknown> };
}

export function safeDecodeParam(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const decoded = decodeURIComponent(raw).trim();
    return decoded.length > 0 ? decoded : null;
  } catch {
    return null;
  }
}

export function parseJsonStringList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function parseJsonUnknownList(raw: string | null | undefined): unknown[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function requireOwnedId(
  rawId: string | undefined,
  notFoundMsg: string,
  check: (id: string) => Promise<boolean>
): Promise<Result<string, Response>> {
  const id = safeDecodeParam(rawId);
  if (!id) return { ok: false, error: json({ message: 'Identificador inválido.' }, 400) };
  if (!(await check(id))) return { ok: false, error: json({ message: notFoundMsg }, 404) };
  return { ok: true, value: id };
}

export function sqlPlaceholders(count: number): string {
  return Array(count).fill('?').join(', ');
}
