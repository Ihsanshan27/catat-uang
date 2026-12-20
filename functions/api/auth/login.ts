import { buildSessionCookie, createSession, verifyPassword } from '../../_lib/auth';
import { cleanText, errorJson, json, readJson } from '../../_lib/http';
import type { Env } from '../../_lib/types';

interface LoginBody {
  email?: string;
  password?: string;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = await readJson<LoginBody>(request);
  const email = cleanText(body?.email, 160).toLowerCase();
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!email || !password) {
    return errorJson('Email dan password wajib diisi.');
  }

  const user = await env.DB.prepare(
    'SELECT id, email, name, password_hash, password_salt FROM users WHERE email = ? LIMIT 1'
  )
    .bind(email)
    .first<{ id: string; email: string; name: string; password_hash: string; password_salt: string }>();

  if (!user) {
    return errorJson('Email atau password salah.', 401);
  }

  const valid = await verifyPassword(password, user.password_hash, user.password_salt);
  if (!valid) {
    return errorJson('Email atau password salah.', 401);
  }

  const token = await createSession(env, user.id);
  return json(
    { user: { id: user.id, email: user.email, name: user.name } },
    200,
    { 'Set-Cookie': buildSessionCookie(token, request) }
  );
};
