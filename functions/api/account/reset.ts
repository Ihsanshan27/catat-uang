import { requireUser, seedDefaultUserData, verifyPassword } from '../../_lib/auth';
import { errorJson, json, readJson } from '../../_lib/http';
import type { Env } from '../../_lib/types';

interface ResetBody {
  password?: string;
  confirm?: string;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const body = await readJson<ResetBody>(request);
  const password = typeof body?.password === 'string' ? body.password : '';
  const confirm = typeof body?.confirm === 'string' ? body.confirm.trim().toUpperCase() : '';

  if (confirm !== 'HAPUS') {
    return errorJson('Ketik HAPUS untuk mengonfirmasi reset data.');
  }
  if (!password) {
    return errorJson('Password wajib diisi untuk verifikasi.');
  }

  const user = await env.DB.prepare(
    'SELECT password_hash, password_salt FROM users WHERE id = ? LIMIT 1'
  )
    .bind(auth.user.id)
    .first<{ password_hash: string; password_salt: string }>();

  if (!user) return errorJson('Akun tidak ditemukan.', 404);

  const valid = await verifyPassword(password, user.password_hash, user.password_salt);
  if (!valid) return errorJson('Password tidak sesuai.', 401);

  const stmts: D1PreparedStatement[] = [
    env.DB.prepare('DELETE FROM transactions WHERE user_id = ?').bind(auth.user.id),
    env.DB.prepare('DELETE FROM debt_payments WHERE user_id = ?').bind(auth.user.id),
    env.DB.prepare('DELETE FROM debts WHERE user_id = ?').bind(auth.user.id),
    env.DB.prepare('DELETE FROM categories WHERE user_id = ?').bind(auth.user.id),
    env.DB.prepare('DELETE FROM wallets WHERE user_id = ?').bind(auth.user.id),
  ];

  // Safely clear optional tables if migrated
  try {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM budgets WHERE user_id = ?').bind(auth.user.id),
      env.DB.prepare('DELETE FROM recurring_transactions WHERE user_id = ?').bind(auth.user.id),
    ]);
  } catch {
    // tables may not exist in older deployments yet
  }

  await env.DB.batch(stmts);
  await seedDefaultUserData(env, auth.user.id);

  return json({ ok: true });
};
