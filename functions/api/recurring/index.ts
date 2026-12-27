import { requireUser } from '../../_lib/auth';
import { cleanText, errorJson, isPositiveInt, json, readJson } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const result = await env.DB.prepare(
    `SELECT
       r.id, r.wallet_id, r.category_id, r.type, r.amount, r.description,
       r.day_of_month, r.last_applied_month, r.created_at,
       w.name AS wallet_name,
       c.name AS category_name,
       c.icon AS category_icon
     FROM recurring_transactions r
     INNER JOIN wallets w ON w.id = r.wallet_id
     LEFT JOIN categories c ON c.id = r.category_id
     WHERE r.user_id = ?
     ORDER BY r.day_of_month ASC, r.created_at DESC`
  )
    .bind(auth.user.id)
    .all();

  return json({ recurring: result.results ?? [] });
};

interface CreateRecurringBody {
  wallet_id?: string;
  category_id?: string | null;
  type?: 'income' | 'expense';
  amount?: number;
  description?: string;
  day_of_month?: number;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const body = await readJson<CreateRecurringBody>(request);
  const type = body?.type;
  const walletId = cleanText(body?.wallet_id, 64);
  const categoryId = body?.category_id ? cleanText(body.category_id, 64) : null;
  const amount = body?.amount;
  const description = cleanText(body?.description, 200);
  const dayOfMonth = Number.isInteger(body?.day_of_month) ? Number(body?.day_of_month) : 1;

  if (type !== 'income' && type !== 'expense') {
    return errorJson('Tipe harus pemasukan atau pengeluaran.');
  }
  if (!walletId) return errorJson('Dompet wajib dipilih.');
  if (!isPositiveInt(amount)) return errorJson('Nominal harus lebih dari 0.');
  if (!description) return errorJson('Nama/catatan template wajib diisi.');
  if (dayOfMonth < 1 || dayOfMonth > 31) return errorJson('Tanggal harus antara 1 sampai 31.');

  const walletCheck = await env.DB.prepare('SELECT id FROM wallets WHERE id = ? AND user_id = ?')
    .bind(walletId, auth.user.id)
    .first();
  if (!walletCheck) return errorJson('Dompet tidak ditemukan.', 404);

  if (categoryId) {
    const catCheck = await env.DB.prepare('SELECT id FROM categories WHERE id = ? AND user_id = ?')
      .bind(categoryId, auth.user.id)
      .first();
    if (!catCheck) return errorJson('Kategori tidak ditemukan.', 404);
  }

  const id = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO recurring_transactions (id, user_id, wallet_id, category_id, type, amount, description, day_of_month)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, auth.user.id, walletId, categoryId, type, amount, description, dayOfMonth)
    .run();

  return json({ id }, 201);
};
