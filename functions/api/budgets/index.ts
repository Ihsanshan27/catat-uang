import { requireUser } from '../../_lib/auth';
import { cleanText, errorJson, isPositiveInt, json, readJson } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const url = new URL(request.url);
  const today = new Date().toISOString().slice(0, 7);
  const monthParam = url.searchParams.get('month');
  const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : today;

  const result = await env.DB.prepare(
    `SELECT
       b.id,
       b.category_id,
       b.month,
       b.amount,
       c.name AS category_name,
       c.icon AS category_icon,
       c.color AS category_color,
       COALESCE((
         SELECT SUM(t.amount)
         FROM transactions t
         WHERE t.user_id = b.user_id
           AND t.category_id = b.category_id
           AND t.type = 'expense'
           AND strftime('%Y-%m', t.tx_date) = b.month
       ), 0) AS spent
     FROM budgets b
     INNER JOIN categories c ON c.id = b.category_id
     WHERE b.user_id = ? AND b.month = ?
     ORDER BY c.name ASC`
  )
    .bind(auth.user.id, month)
    .all();

  return json({ month, budgets: result.results ?? [] });
};

interface UpsertBudgetBody {
  category_id?: string;
  month?: string;
  amount?: number;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const body = await readJson<UpsertBudgetBody>(request);
  const categoryId = cleanText(body?.category_id, 64);
  const month = cleanText(body?.month, 7);
  const amount = body?.amount;

  if (!categoryId) return errorJson('Kategori wajib dipilih.');
  if (!/^\d{4}-\d{2}$/.test(month)) return errorJson('Format bulan tidak valid (YYYY-MM).');
  if (!isPositiveInt(amount)) return errorJson('Nominal budget harus lebih dari 0.');

  const cat = await env.DB.prepare(
    "SELECT id FROM categories WHERE id = ? AND user_id = ? AND type = 'expense'"
  )
    .bind(categoryId, auth.user.id)
    .first();
  if (!cat) return errorJson('Kategori pengeluaran tidak ditemukan.', 404);

  const existing = await env.DB.prepare(
    'SELECT id FROM budgets WHERE user_id = ? AND category_id = ? AND month = ?'
  )
    .bind(auth.user.id, categoryId, month)
    .first<{ id: string }>();

  if (existing) {
    await env.DB.prepare('UPDATE budgets SET amount = ? WHERE id = ? AND user_id = ?')
      .bind(amount, existing.id, auth.user.id)
      .run();
    return json({ id: existing.id, updated: true });
  }

  const id = crypto.randomUUID();
  await env.DB.prepare(
    'INSERT INTO budgets (id, user_id, category_id, month, amount) VALUES (?, ?, ?, ?, ?)'
  )
    .bind(id, auth.user.id, categoryId, month, amount)
    .run();

  return json({ id, updated: false }, 201);
};
