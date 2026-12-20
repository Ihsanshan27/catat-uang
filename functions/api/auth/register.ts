import { buildSessionCookie, createSession, hashPassword, seedDefaultUserData } from '../../_lib/auth';
import { cleanText, errorJson, json, readJson } from '../../_lib/http';
import type { Env } from '../../_lib/types';

interface RegisterBody {
  email?: string;
  password?: string;
  name?: string;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (env.ALLOW_REGISTRATION !== 'true') {
    return errorJson('Pendaftaran akun baru sedang ditutup.', 403);
  }

  const body = await readJson<RegisterBody>(request);
  const email = cleanText(body?.email, 160).toLowerCase();
  const name = cleanText(body?.name, 80) || email.split('@')[0] || 'Pengguna';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return errorJson('Format email tidak valid.');
  }
  if (password.length < 8) {
    return errorJson('Password minimal 8 karakter.');
  }

  const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ? LIMIT 1')
    .bind(email)
    .first<{ id: string }>();

  if (existing) {
    return errorJson('Email sudah terdaftar.', 409);
  }

  const userId = crypto.randomUUID();
  const { hash, salt } = await hashPassword(password);

  await env.DB.prepare(
    'INSERT INTO users (id, email, name, password_hash, password_salt) VALUES (?, ?, ?, ?, ?)'
  )
    .bind(userId, email, name, hash, salt)
    .run();

  await seedDefaultUserData(env, userId);

  const token = await createSession(env, userId);
  return json(
    { user: { id: userId, email, name } },
    201,
    { 'Set-Cookie': buildSessionCookie(token, request) }
  );
};
