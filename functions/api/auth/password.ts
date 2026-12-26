import { hashPassword, requireUser, verifyPassword } from '../../_lib/auth';
import { errorJson, json, readJson } from '../../_lib/http';
import type { Env } from '../../_lib/types';

interface ChangePasswordBody {
  currentPassword?: string;
  newPassword?: string;
}

export const onRequestPut: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const body = await readJson<ChangePasswordBody>(request);
  const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

  if (!currentPassword || !newPassword) {
    return errorJson('Password lama dan password baru wajib diisi.');
  }
  if (newPassword.length < 8) {
    return errorJson('Password baru minimal 8 karakter.');
  }
  if (currentPassword === newPassword) {
    return errorJson('Password baru harus berbeda dari password lama.');
  }

  const row = await env.DB.prepare(
    'SELECT password_hash, password_salt FROM users WHERE id = ? LIMIT 1'
  )
    .bind(auth.user.id)
    .first<{ password_hash: string; password_salt: string }>();

  if (!row) {
    return errorJson('Akun tidak ditemukan.', 404);
  }

  const valid = await verifyPassword(currentPassword, row.password_hash, row.password_salt);
  if (!valid) {
    return errorJson('Password lama tidak sesuai.', 401);
  }

  const { hash, salt } = await hashPassword(newPassword);
  await env.DB.prepare('UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?')
    .bind(hash, salt, auth.user.id)
    .run();

  return json({ ok: true });
};
