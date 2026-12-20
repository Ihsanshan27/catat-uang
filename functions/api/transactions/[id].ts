import { requireUser } from '../../_lib/auth';
import { cleanText, errorJson, isPositiveInt, isValidDate, json, readJson } from '../../_lib/http';
import type { Env } from '../../_lib/types';

interface UpdateTxBody {
  wallet_id?: string;
  to_wallet_id?: string | null;
  category_id?: string | null;
  type?: 'income' | 'expense' | 'transfer';
  amount?: number;
  description?: string;
  tx_date?: string;
}

export const onRequestPut: PagesFunction<Env, 'id'> = async ({ request, env, params }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const id = params.id;
  const existing = await env.DB.prepare('SELECT id, debt_payment_id FROM transactions WHERE id = ? AND user_id = ?')
    .bind(id, auth.user.id)
    .first<{ id: string; debt_payment_id: string | null }>();

  if (!existing) return errorJson('Transaksi tidak ditemukan.', 404);
  if (existing.debt_payment_id) {
    return errorJson('Transaksi dari cicilan hutang hanya bisa diubah lewat menu Hutang & Piutang.');
  }

  const body = await readJson<UpdateTxBody>(request);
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
  if (!isValidDate(txDate)) return errorJson('Tanggal tidak valid.');
  if (type === 'transfer' && (!toWalletId || toWalletId === walletId)) {
    return errorJson('Dompet tujuan transfer harus berbeda.');
  }

  await env.DB.prepare(
    `UPDATE transactions
     SET wallet_id = ?, to_wallet_id = ?, category_id = ?, type = ?, amount = ?, description = ?, tx_date = ?
     WHERE id = ? AND user_id = ?`
  )
    .bind(
      walletId,
      type === 'transfer' ? toWalletId : null,
      type === 'transfer' ? null : categoryId,
      type,
      amount,
      description,
      txDate,
      id,
      auth.user.id
    )
    .run();

  return json({ ok: true });
};

export const onRequestDelete: PagesFunction<Env, 'id'> = async ({ request, env, params }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const existing = await env.DB.prepare('SELECT id, debt_payment_id FROM transactions WHERE id = ? AND user_id = ?')
    .bind(params.id, auth.user.id)
    .first<{ id: string; debt_payment_id: string | null }>();

  if (!existing) return errorJson('Transaksi tidak ditemukan.', 404);

  if (existing.debt_payment_id) {
    return errorJson('Hapus cicilan terkait dari halaman Hutang & Piutang agar saldo hutang tetap akurat.');
  }

  await env.DB.prepare('DELETE FROM transactions WHERE id = ? AND user_id = ?')
    .bind(params.id, auth.user.id)
    .run();

  return json({ ok: true });
};
