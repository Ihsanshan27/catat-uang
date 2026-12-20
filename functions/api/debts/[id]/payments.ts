import { requireUser } from '../../../_lib/auth';
import { cleanText, errorJson, isPositiveInt, isValidDate, json, readJson } from '../../../_lib/http';
import type { Env } from '../../../_lib/types';

interface PaymentBody {
  amount?: number;
  paid_date?: string;
  wallet_id?: string | null;
  record_transaction?: boolean;
  note?: string;
}

export const onRequestPost: PagesFunction<Env, 'id'> = async ({ request, env, params }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const debt = await env.DB.prepare(
    'SELECT id, direction, person_name, amount, paid_amount FROM debts WHERE id = ? AND user_id = ?'
  )
    .bind(params.id, auth.user.id)
    .first<{ id: string; direction: 'debt' | 'receivable'; person_name: string; amount: number; paid_amount: number }>();

  if (!debt) return errorJson('Data hutang/piutang tidak ditemukan.', 404);

  const remaining = debt.amount - debt.paid_amount;
  if (remaining <= 0) return errorJson('Hutang/piutang ini sudah lunas.');

  const body = await readJson<PaymentBody>(request);
  const amount = body?.amount;
  const paidDate = body?.paid_date;
  const note = cleanText(body?.note, 200);
  const recordTx = body?.record_transaction !== false;
  const walletId = body?.wallet_id ? cleanText(body.wallet_id, 64) : null;

  if (!isPositiveInt(amount)) return errorJson('Nominal cicilan harus lebih dari 0.');
  if (amount > remaining) {
    return errorJson(`Nominal melebihi sisa tagihan (${remaining}).`);
  }
  if (!isValidDate(paidDate)) return errorJson('Tanggal bayar tidak valid.');

  if (recordTx && walletId) {
    const walletCheck = await env.DB.prepare('SELECT id FROM wallets WHERE id = ? AND user_id = ?')
      .bind(walletId, auth.user.id)
      .first();
    if (!walletCheck) return errorJson('Dompet tidak ditemukan.', 404);
  }

  const paymentId = crypto.randomUUID();
  const newPaid = debt.paid_amount + amount;
  const newStatus = newPaid >= debt.amount ? 'paid' : 'partial';

  const stmts: D1PreparedStatement[] = [
    env.DB.prepare(
      `INSERT INTO debt_payments (id, user_id, debt_id, wallet_id, amount, paid_date, note)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(paymentId, auth.user.id, debt.id, recordTx ? walletId : null, amount, paidDate, note),
    env.DB.prepare(
      'UPDATE debts SET paid_amount = ?, status = ? WHERE id = ? AND user_id = ?'
    ).bind(newPaid, newStatus, debt.id, auth.user.id),
  ];

  if (recordTx && walletId) {
    const txType = debt.direction === 'debt' ? 'expense' : 'income';
    const txDesc =
      note ||
      (debt.direction === 'debt'
        ? `Bayar hutang ke ${debt.person_name}`
        : `Terima bayaran piutang dari ${debt.person_name}`);
    stmts.push(
      env.DB.prepare(
        `INSERT INTO transactions (id, user_id, wallet_id, to_wallet_id, category_id, type, amount, description, tx_date, debt_payment_id)
         VALUES (?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?)`
      ).bind(crypto.randomUUID(), auth.user.id, walletId, txType, amount, txDesc, paidDate, paymentId)
    );
  }

  await env.DB.batch(stmts);
  return json({ id: paymentId, paid_amount: newPaid, status: newStatus }, 201);
};

export const onRequestDelete: PagesFunction<Env, 'id'> = async ({ request, env, params }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const url = new URL(request.url);
  const paymentId = url.searchParams.get('paymentId');
  if (!paymentId) return errorJson('paymentId wajib diisi.');

  const payment = await env.DB.prepare(
    'SELECT id, debt_id, amount FROM debt_payments WHERE id = ? AND debt_id = ? AND user_id = ?'
  )
    .bind(paymentId, params.id, auth.user.id)
    .first<{ id: string; debt_id: string; amount: number }>();

  if (!payment) return errorJson('Riwayat pembayaran tidak ditemukan.', 404);

  const debt = await env.DB.prepare('SELECT amount, paid_amount FROM debts WHERE id = ? AND user_id = ?')
    .bind(params.id, auth.user.id)
    .first<{ amount: number; paid_amount: number }>();

  if (!debt) return errorJson('Data hutang/piutang tidak ditemukan.', 404);

  const newPaid = Math.max(0, debt.paid_amount - payment.amount);
  const newStatus = newPaid >= debt.amount ? 'paid' : newPaid > 0 ? 'partial' : 'unpaid';

  await env.DB.batch([
    env.DB.prepare('DELETE FROM transactions WHERE debt_payment_id = ? AND user_id = ?').bind(paymentId, auth.user.id),
    env.DB.prepare('DELETE FROM debt_payments WHERE id = ? AND user_id = ?').bind(paymentId, auth.user.id),
    env.DB.prepare('UPDATE debts SET paid_amount = ?, status = ? WHERE id = ? AND user_id = ?').bind(
      newPaid,
      newStatus,
      params.id,
      auth.user.id
    ),
  ]);

  return json({ ok: true, paid_amount: newPaid, status: newStatus });
};
