import { requireUser } from '../../_lib/auth';
import { cleanText, errorJson, isPositiveInt, isValidDate, json, readJson } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const url = new URL(request.url);
  const month = url.searchParams.get('month'); // YYYY-MM
  const startDate = url.searchParams.get('startDate'); // YYYY-MM-DD
  const endDate = url.searchParams.get('endDate'); // YYYY-MM-DD
  const type = url.searchParams.get('type'); // income | expense | transfer
  const walletId = url.searchParams.get('walletId');
  const categoryId = url.searchParams.get('categoryId');
  const source = url.searchParams.get('source'); // regular | debt
  const minAmountRaw = url.searchParams.get('minAmount');
  const maxAmountRaw = url.searchParams.get('maxAmount');
  const q = cleanText(url.searchParams.get('q'), 80);

  const conditions = ['t.user_id = ?'];
  const binds: (string | number)[] = [auth.user.id];

  const hasCustomRange = isValidDate(startDate) || isValidDate(endDate);
  if (hasCustomRange) {
    if (isValidDate(startDate)) {
      conditions.push('t.tx_date >= ?');
      binds.push(startDate);
    }
    if (isValidDate(endDate)) {
      conditions.push('t.tx_date <= ?');
      binds.push(endDate);
    }
  } else if (month && /^\d{4}-\d{2}$/.test(month)) {
    conditions.push("strftime('%Y-%m', t.tx_date) = ?");
    binds.push(month);
  }
  if (type && ['income', 'expense', 'transfer'].includes(type)) {
    conditions.push('t.type = ?');
    binds.push(type);
  }
  if (walletId) {
    conditions.push('(t.wallet_id = ? OR t.to_wallet_id = ?)');
    binds.push(walletId, walletId);
  }
  if (categoryId) {
    conditions.push('t.category_id = ?');
    binds.push(categoryId);
  }
  if (source === 'regular') {
    conditions.push('t.debt_payment_id IS NULL');
  } else if (source === 'debt') {
    conditions.push('t.debt_payment_id IS NOT NULL');
  }
  if (minAmountRaw !== null && /^\d+$/.test(minAmountRaw)) {
    const minAmount = parseInt(minAmountRaw, 10);
    if (minAmount > 0) {
      conditions.push('t.amount >= ?');
      binds.push(minAmount);
    }
  }
  if (maxAmountRaw !== null && /^\d+$/.test(maxAmountRaw)) {
    const maxAmount = parseInt(maxAmountRaw, 10);
    if (maxAmount > 0) {
      conditions.push('t.amount <= ?');
      binds.push(maxAmount);
    }
  }
  if (q) {
    conditions.push('(t.description LIKE ? OR c.name LIKE ? OR w.name LIKE ?)');
    const like = `%${q}%`;
    binds.push(like, like, like);
  }

  const sql = `
    SELECT
      t.id, t.wallet_id, t.to_wallet_id, t.category_id, t.type, t.amount,
      t.description, t.tx_date, t.debt_payment_id, t.created_at,
      w.name AS wallet_name,
      tw.name AS to_wallet_name,
      c.name AS category_name,
      c.icon AS category_icon,
      c.color AS category_color
    FROM transactions t
    INNER JOIN wallets w ON w.id = t.wallet_id
    LEFT JOIN wallets tw ON tw.id = t.to_wallet_id
    LEFT JOIN categories c ON c.id = t.category_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY t.tx_date DESC, t.created_at DESC
    LIMIT 500
  `;

  const result = await env.DB.prepare(sql).bind(...binds).all();
  return json({ transactions: result.results ?? [] });
};

interface CreateTxBody {
  wallet_id?: string;
  to_wallet_id?: string | null;
  category_id?: string | null;
  type?: 'income' | 'expense' | 'transfer';
  amount?: number;
  description?: string;
  tx_date?: string;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const body = await readJson<CreateTxBody>(request);
  const type = body?.type;
  const walletId = cleanText(body?.wallet_id, 64);
  const toWalletId = body?.to_wallet_id ? cleanText(body.to_wallet_id, 64) : null;
  const categoryId = body?.category_id ? cleanText(body.category_id, 64) : null;
  const amount = body?.amount;
  const description = cleanText(body?.description, 200);
  const txDate = body?.tx_date;

  if (!type || !['income', 'expense', 'transfer'].includes(type)) {
    return errorJson('Tipe transaksi tidak valid.');
  }
  if (!walletId) return errorJson('Dompet wajib dipilih.');
  if (!isPositiveInt(amount)) return errorJson('Nominal harus lebih dari 0.');
  if (!isValidDate(txDate)) return errorJson('Tanggal tidak valid (YYYY-MM-DD).');
  if (type === 'transfer') {
    if (!toWalletId || toWalletId === walletId) {
      return errorJson('Dompet tujuan transfer harus berbeda dari dompet asal.');
    }
  }

  // Pastikan dompet milik user
  const walletCheck = await env.DB.prepare('SELECT id FROM wallets WHERE id = ? AND user_id = ?')
    .bind(walletId, auth.user.id)
    .first();
  if (!walletCheck) return errorJson('Dompet tidak ditemukan.', 404);

  if (type === 'transfer' && toWalletId) {
    const toCheck = await env.DB.prepare('SELECT id FROM wallets WHERE id = ? AND user_id = ?')
      .bind(toWalletId, auth.user.id)
      .first();
    if (!toCheck) return errorJson('Dompet tujuan tidak ditemukan.', 404);
  }

  const finalCategoryId = type === 'transfer' ? null : categoryId;
  if (finalCategoryId) {
    const catCheck = await env.DB.prepare('SELECT id FROM categories WHERE id = ? AND user_id = ?')
      .bind(finalCategoryId, auth.user.id)
      .first();
    if (!catCheck) return errorJson('Kategori tidak ditemukan.', 404);
  }

  const id = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO transactions (id, user_id, wallet_id, to_wallet_id, category_id, type, amount, description, tx_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, auth.user.id, walletId, type === 'transfer' ? toWalletId : null, finalCategoryId, type, amount, description, txDate)
    .run();

  return json({ id }, 201);
};
