import { isValidEmail, str } from '../shared/domain';
import { getClientAdherence, getClientExerciseHistory, listClientPrs } from './analytics';
import {
  type AuthUser,
  createSession,
  getAuthenticatedUser,
  hashPassword,
  revokeSession,
  verifyPassword
} from './auth';
import {
  createClient,
  deleteClient,
  listClientPlans,
  listClientRoutines,
  listClients,
  patchClient
} from './clients';
import { createCustomExercise, deleteCustomExercise, listCatalogExercises } from './exercises';
import {
  buildSessionCookie,
  clearSessionCookie,
  json,
  parseJsonBody
} from './http';
import {
  createClientMeasurement,
  deleteClientMeasurement,
  deleteClientPhoto,
  getClientCheckins,
  getClientPhotoBlob,
  listClientMeasurements,
  listClientPhotos,
  uploadClientPhoto,
  upsertClientCheckin
} from './progress';
import {
  createClientShareLink,
  getClientShareLink,
  getPublicSharedClient,
  revokeClientShareLink
} from './share';
import {
  createProgramTemplate,
  deleteProgramTemplate,
  getPlanBlueprint,
  listProgramTemplates
} from './templates';
import {
  addRoutineExercise,
  combineDayWorkouts,
  createAdHocRoutine,
  deletePlan,
  deleteRoutineExercise,
  patchPlan,
  patchRoutineExercise,
  renameRoutine,
  reorderRoutineExercises,
  replicatePlan,
  upsertSetResult
} from './workouts';

export interface WorkerEnv {
  DB: D1Database;
  PHOTOS?: R2Bucket;
}

interface UserRow extends AuthUser {
  password_hash: string;
}

interface RouteContext {
  request: Request;
  db: D1Database;
  env: WorkerEnv;
  url: URL;
  params: readonly string[];
}

interface AuthedRouteContext extends RouteContext {
  user: AuthUser;
}

interface RouteDef<Ctx> {
  method: string;
  pattern: RegExp;
  handle: (ctx: Ctx) => Promise<Response>;
}

async function handleHealth(ctx: RouteContext): Promise<Response> {
  const row = await ctx.db.prepare('SELECT COUNT(*) AS count FROM exercises').first<{ count: number }>();
  return json({ ok: true, exercises: row?.count ?? 0 });
}

async function handleRegister(ctx: RouteContext): Promise<Response> {
  const parsed = await parseJsonBody(ctx.request);
  if (!parsed.ok) return parsed.error;

  const email = str(parsed.value.email).toLowerCase();
  const password = str(parsed.value.password);
  if (!isValidEmail(email) || password.length < 8) {
    return json({ message: 'Correo válido y contraseña de al menos 8 caracteres requeridos.' }, 400);
  }
  if (await ctx.db.prepare('SELECT id FROM users WHERE email = ?').bind(email).first()) {
    return json({ message: 'Este correo ya está registrado. Inicia sesión.' }, 409);
  }

  const id = crypto.randomUUID();
  const name = str(parsed.value.name) || email.split('@')[0] || 'Entrenador';
  await ctx.db
    .prepare('INSERT INTO users (id, email, password_hash, name) VALUES (?, ?, ?, ?)')
    .bind(id, email, await hashPassword(password), name)
    .run();

  const token = await createSession(ctx.db, id);
  const cookie = buildSessionCookie(token, ctx.url.protocol === 'https:');
  return json({ token, user: { id, email, name } }, 201, { 'Set-Cookie': cookie });
}

async function handleLogin(ctx: RouteContext): Promise<Response> {
  const parsed = await parseJsonBody(ctx.request);
  if (!parsed.ok) return parsed.error;

  const email = str(parsed.value.email).toLowerCase();
  const password = str(parsed.value.password);
  if (!email || !password) return json({ message: 'Ingresa tu correo y contraseña.' }, 400);

  const row = await ctx.db
    .prepare('SELECT id, email, name, password_hash FROM users WHERE email = ?')
    .bind(email)
    .first<UserRow>();
  if (!row || !(await verifyPassword(password, row.password_hash))) {
    return json({ message: 'Correo o contraseña incorrectos.' }, 401);
  }

  const token = await createSession(ctx.db, row.id);
  const cookie = buildSessionCookie(token, ctx.url.protocol === 'https:');
  return json({ token, user: { id: row.id, email: row.email, name: row.name } }, 200, { 'Set-Cookie': cookie });
}

async function handleLogout(ctx: RouteContext): Promise<Response> {
  await revokeSession(ctx.request, ctx.db);
  return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie(ctx.url.protocol === 'https:') });
}

const PUBLIC_ROUTES: readonly RouteDef<RouteContext>[] = [
  { method: 'GET', pattern: /^\/api\/health$/, handle: handleHealth },
  { method: 'POST', pattern: /^\/api\/auth\/register$/, handle: handleRegister },
  { method: 'POST', pattern: /^\/api\/auth\/login$/, handle: handleLogin },
  { method: 'POST', pattern: /^\/api\/auth\/logout$/, handle: handleLogout },
  { method: 'GET', pattern: /^\/api\/exercises$/, handle: ({ request, db, url }) => listCatalogExercises(request, db, url) },
  { method: 'GET', pattern: /^\/api\/share\/([^/]+)$/, handle: ({ db, params }) => getPublicSharedClient(db, params[0]) }
];

const PROTECTED_ROUTES: readonly RouteDef<AuthedRouteContext>[] = [
  { method: 'GET', pattern: /^\/api\/auth\/me$/, handle: async ({ user }) => json({ user }) },
  { method: 'GET', pattern: /^\/api\/clients$/, handle: ({ db, user }) => listClients(db, user) },
  { method: 'POST', pattern: /^\/api\/clients$/, handle: ({ request, db, user }) => createClient(request, db, user) },
  { method: 'PATCH', pattern: /^\/api\/clients\/([^/]+)$/, handle: ({ request, db, user, params }) => patchClient(request, db, user, params[0]) },
  { method: 'DELETE', pattern: /^\/api\/clients\/([^/]+)$/, handle: ({ db, user, params }) => deleteClient(db, user, params[0]) },
  { method: 'GET', pattern: /^\/api\/clients\/([^/]+)\/plans$/, handle: ({ db, user, params }) => listClientPlans(db, user, params[0]) },
  { method: 'GET', pattern: /^\/api\/clients\/([^/]+)\/routines$/, handle: ({ db, user, url, params }) => listClientRoutines(db, user, url, params[0]) },
  { method: 'POST', pattern: /^\/api\/clients\/([^/]+)\/routines\/combine$/, handle: ({ request, db, user, params }) => combineDayWorkouts(request, db, user, params[0]) },
  { method: 'GET', pattern: /^\/api\/clients\/([^/]+)\/measurements$/, handle: ({ db, user, params }) => listClientMeasurements(db, user, params[0]) },
  { method: 'POST', pattern: /^\/api\/clients\/([^/]+)\/measurements$/, handle: ({ request, db, user, params }) => createClientMeasurement(request, db, user, params[0]) },
  { method: 'DELETE', pattern: /^\/api\/measurements\/([^/]+)$/, handle: ({ db, user, params }) => deleteClientMeasurement(db, user, params[0]) },
  { method: 'GET', pattern: /^\/api\/clients\/([^/]+)\/photos$/, handle: ({ db, user, params }) => listClientPhotos(db, user, params[0]) },
  { method: 'POST', pattern: /^\/api\/clients\/([^/]+)\/photos$/, handle: ({ request, db, env, user, params }) => uploadClientPhoto(request, db, env.PHOTOS, user, params[0]) },
  { method: 'GET', pattern: /^\/api\/clients\/([^/]+)\/photos\/([^/]+)\/blob$/, handle: ({ db, env, user, params }) => getClientPhotoBlob(db, env.PHOTOS, user, params[0], params[1]) },
  { method: 'DELETE', pattern: /^\/api\/photos\/([^/]+)$/, handle: ({ db, env, user, params }) => deleteClientPhoto(db, env.PHOTOS, user, params[0]) },
  { method: 'GET', pattern: /^\/api\/clients\/([^/]+)\/checkins$/, handle: ({ db, user, url, params }) => getClientCheckins(db, user, url, params[0]) },
  { method: 'PUT', pattern: /^\/api\/clients\/([^/]+)\/checkins$/, handle: ({ request, db, user, params }) => upsertClientCheckin(request, db, user, params[0]) },
  { method: 'GET', pattern: /^\/api\/clients\/([^/]+)\/exercises\/([^/]+)\/history$/, handle: ({ db, user, params }) => getClientExerciseHistory(db, user, params[0], params[1]) },
  { method: 'GET', pattern: /^\/api\/clients\/([^/]+)\/prs$/, handle: ({ db, user, params }) => listClientPrs(db, user, params[0]) },
  { method: 'GET', pattern: /^\/api\/clients\/([^/]+)\/adherence$/, handle: ({ db, user, params }) => getClientAdherence(db, user, params[0]) },
  { method: 'GET', pattern: /^\/api\/clients\/([^/]+)\/share$/, handle: ({ db, user, params }) => getClientShareLink(db, user, params[0]) },
  { method: 'POST', pattern: /^\/api\/clients\/([^/]+)\/share$/, handle: ({ db, user, params }) => createClientShareLink(db, user, params[0]) },
  { method: 'DELETE', pattern: /^\/api\/clients\/([^/]+)\/share$/, handle: ({ db, user, params }) => revokeClientShareLink(db, user, params[0]) },
  { method: 'POST', pattern: /^\/api\/plans\/replicate$/, handle: ({ request, db, user }) => replicatePlan(request, db, user) },
  { method: 'GET', pattern: /^\/api\/plans\/([^/]+)\/blueprint$/, handle: ({ db, user, params }) => getPlanBlueprint(db, user, params[0]) },
  { method: 'PATCH', pattern: /^\/api\/plans\/([^/]+)$/, handle: ({ request, db, user, params }) => patchPlan(request, db, user, params[0]) },
  { method: 'DELETE', pattern: /^\/api\/plans\/([^/]+)$/, handle: ({ db, user, params }) => deletePlan(db, user, params[0]) },
  { method: 'POST', pattern: /^\/api\/exercises$/, handle: ({ request, db, user }) => createCustomExercise(request, db, user) },
  { method: 'DELETE', pattern: /^\/api\/exercises\/([^/]+)$/, handle: ({ db, user, params }) => deleteCustomExercise(db, user, params[0]) },
  { method: 'GET', pattern: /^\/api\/templates$/, handle: ({ db, user }) => listProgramTemplates(db, user) },
  { method: 'POST', pattern: /^\/api\/templates$/, handle: ({ request, db, user }) => createProgramTemplate(request, db, user) },
  { method: 'DELETE', pattern: /^\/api\/templates\/([^/]+)$/, handle: ({ db, user, params }) => deleteProgramTemplate(db, user, params[0]) },
  { method: 'POST', pattern: /^\/api\/routines\/adhoc$/, handle: ({ request, db, user }) => createAdHocRoutine(request, db, user) },
  { method: 'PATCH', pattern: /^\/api\/routines\/([^/]+)$/, handle: ({ request, db, user, params }) => renameRoutine(request, db, user, params[0]) },
  { method: 'POST', pattern: /^\/api\/routines\/([^/]+)\/exercises$/, handle: ({ request, db, user, params }) => addRoutineExercise(request, db, user, params[0]) },
  { method: 'PUT', pattern: /^\/api\/routines\/([^/]+)\/reorder$/, handle: ({ request, db, user, params }) => reorderRoutineExercises(request, db, user, params[0]) },
  { method: 'PATCH', pattern: /^\/api\/routine-exercises\/([^/]+)$/, handle: ({ request, db, user, params }) => patchRoutineExercise(request, db, user, params[0]) },
  { method: 'DELETE', pattern: /^\/api\/routine-exercises\/([^/]+)$/, handle: ({ db, user, params }) => deleteRoutineExercise(db, user, params[0]) },
  { method: 'PUT', pattern: /^\/api\/sets$/, handle: ({ request, db, user }) => upsertSetResult(request, db, user) }
];

function matchRoute<Ctx>(
  routes: readonly RouteDef<Ctx>[],
  method: string,
  pathname: string
): { route: RouteDef<Ctx>; params: string[] } | null {
  for (const route of routes) {
    if (route.method !== method) continue;
    const match = route.pattern.exec(pathname);
    if (match) return { route, params: match.slice(1) };
  }
  return null;
}

async function handleApi(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const method = request.method.toUpperCase();

  const publicHit = matchRoute(PUBLIC_ROUTES, method, url.pathname);
  if (publicHit) {
    return await publicHit.route.handle({ request, db: env.DB, env, url, params: publicHit.params });
  }

  const user = await getAuthenticatedUser(request, env.DB);
  if (!user) return json({ message: 'Tu sesión expiró. Inicia sesión nuevamente.' }, 401);

  const authedHit = matchRoute(PROTECTED_ROUTES, method, url.pathname);
  if (!authedHit) return json({ message: 'Ruta API no encontrada.' }, 404);
  return await authedHit.route.handle({ request, db: env.DB, env, url, params: authedHit.params, user });
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    try {
      const url = new URL(request.url);
      if (url.pathname.startsWith('/api/')) return await handleApi(request, env);
      return new Response('Not Found', { status: 404 });
    } catch (error) {
      console.error(
        JSON.stringify({
          message: 'worker unhandled error',
          error: error instanceof Error ? error.message : String(error),
          method: request.method,
          path: new URL(request.url).pathname
        })
      );
      return json({ message: 'Ocurrió un problema temporal. Intenta de nuevo.' }, 500);
    }
  }
} satisfies ExportedHandler<WorkerEnv>;
