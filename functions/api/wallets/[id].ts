import { requireUser } from '../../_lib/auth';
import { cleanText, errorJson, isNonNegativeInt, json, readJson } from '../../_lib/http';
import type { Env } from '../../_lib/types';

interface UpdateWalletBody {
  name?: string;
  type?: 'cash' | 'bank' | 'ewallet' | 'other';
  initial_balance?: number;
  color?: string;
}

export const onRequestPut: PagesFunction<Env, 'id'> = async ({ request, env, params }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const id = params.id;
  const existing = await env.DB.prepare('SELECT id FROM wallets WHERE id = ? AND user_id = ?')
    .bind(id, auth.user.id)
    .first();
  if (!existing) return errorJson('Dompet tidak ditemukan.', 404);

  const body = await readJson<UpdateWalletBody>(request);
  const name = cleanText(body?.name, 60);
  const type = body?.type ?? 'other';
  const initialBalance = body?.initial_balance ?? 0;
  const color = cleanText(body?.color, 20) || '#14532D';

  if (!name) return errorJson('Nama dompet wajib diisi.');
  if (!['cash', 'bank', 'ewallet', 'other'].includes(type)) {
    return errorJson('Tipe dompet tidak valid.');
  }
  if (!isNonNegativeInt(initialBalance)) {
    return errorJson('Saldo awal harus angka bulat >= 0.');
  }

  await env.DB.prepare(
    'UPDATE wallets SET name = ?, type = ?, initial_balance = ?, color = ? WHERE id = ? AND user_id = ?'
  )
    .bind(name, type, initialBalance, color, id, auth.user.id)
    .run();

  return json({ ok: true });
};

export const onRequestDelete: PagesFunction<Env, 'id'> = async ({ request, env, params }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const id = params.id;
  const res = await env.DB.prepare(
    'UPDATE wallets SET is_archived = 1 WHERE id = ? AND user_id = ?'
  )
    .bind(id, auth.user.id)
    .run();

  if ((res.meta?.changes ?? 0) === 0) {
    return errorJson('Dompet tidak ditemukan.', 404);
  }
  return json({ ok: true });
};
