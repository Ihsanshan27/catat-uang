import { requireUser } from '../../_lib/auth';
import { cleanText, errorJson, isNonNegativeInt, json, readJson } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export interface WalletRow {
  id: string;
  name: string;
  type: 'cash' | 'bank' | 'ewallet' | 'other';
  initial_balance: number;
  color: string;
  is_archived: number;
  created_at: string;
  balance: number;
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const result = await env.DB.prepare(
    `SELECT
       w.id, w.name, w.type, w.initial_balance, w.color, w.is_archived, w.created_at,
       w.initial_balance
         + COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.user_id = w.user_id AND t.wallet_id = w.id AND t.type = 'income'), 0)
         - COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.user_id = w.user_id AND t.wallet_id = w.id AND t.type = 'expense'), 0)
         - COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.user_id = w.user_id AND t.wallet_id = w.id AND t.type = 'transfer'), 0)
         + COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.user_id = w.user_id AND t.to_wallet_id = w.id AND t.type = 'transfer'), 0)
         AS balance
     FROM wallets w
     WHERE w.user_id = ? AND w.is_archived = 0
     ORDER BY w.created_at ASC`
  )
    .bind(auth.user.id)
    .all<WalletRow>();

  return json({ wallets: result.results ?? [] });
};

interface CreateWalletBody {
  name?: string;
  type?: 'cash' | 'bank' | 'ewallet' | 'other';
  initial_balance?: number;
  color?: string;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const body = await readJson<CreateWalletBody>(request);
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

  const id = crypto.randomUUID();
  await env.DB.prepare(
    'INSERT INTO wallets (id, user_id, name, type, initial_balance, color) VALUES (?, ?, ?, ?, ?, ?)'
  )
    .bind(id, auth.user.id, name, type, initialBalance, color)
    .run();

  return json(
    {
      wallet: {
        id,
        name,
        type,
        initial_balance: initialBalance,
        color,
        is_archived: 0,
        balance: initialBalance,
      },
    },
    201
  );
};
