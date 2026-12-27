import { requireUser } from '../../../_lib/auth';
import { errorJson, json, readJson } from '../../../_lib/http';
import type { Env } from '../../../_lib/types';

interface ApplyBody {
  month?: string; // YYYY-MM
}

function clampDate(month: string, day: number): string {
  const [y, m] = month.split('-').map(Number);
  const maxDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const safeDay = Math.max(1, Math.min(maxDay, day));
  return `${month}-${String(safeDay).padStart(2, '0')}`;
}

export const onRequestPost: PagesFunction<Env, 'id'> = async ({ request, env, params }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const body = await readJson<ApplyBody>(request);
  const defaultMonth = new Date().toISOString().slice(0, 7);
  const month = body?.month && /^\d{4}-\d{2}$/.test(body.month) ? body.month : defaultMonth;

  const tpl = await env.DB.prepare(
    `SELECT id, wallet_id, category_id, type, amount, description, day_of_month
     FROM recurring_transactions
     WHERE id = ? AND user_id = ?`
  )
    .bind(params.id, auth.user.id)
    .first<{
      id: string;
      wallet_id: string;
      category_id: string | null;
      type: 'income' | 'expense';
      amount: number;
      description: string;
      day_of_month: number;
    }>();

  if (!tpl) return errorJson('Template berulang tidak ditemukan.', 404);

  const txId = crypto.randomUUID();
  const txDate = clampDate(month, tpl.day_of_month);

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO transactions (id, user_id, wallet_id, to_wallet_id, category_id, type, amount, description, tx_date)
       VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?)`
    ).bind(txId, auth.user.id, tpl.wallet_id, tpl.category_id, tpl.type, tpl.amount, tpl.description, txDate),
    env.DB.prepare(
      'UPDATE recurring_transactions SET last_applied_month = ? WHERE id = ? AND user_id = ?'
    ).bind(month, tpl.id, auth.user.id),
  ]);

  return json({ id: txId, tx_date: txDate, last_applied_month: month }, 201);
};
