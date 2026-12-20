import { buildClearSessionCookie, destroySession } from '../../_lib/auth';
import { json } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  await destroySession(env, request);
  return json({ ok: true }, 200, { 'Set-Cookie': buildClearSessionCookie(request) });
};
