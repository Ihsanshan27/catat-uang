import { requireUser } from '../../_lib/auth';
import { cleanText, errorJson, isPositiveInt, isValidDate, json, readJson } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestGet: PagesFunction<Env, 'id'> = async ({ request, env, params }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const debt = await env.DB.prepare(
    `SELECT id, direction, person_name, amount, paid_amount, due_date, note, status, created_at
     FROM debts WHERE id = ? AND user_id = ?`
  )
    .bind(params.id, auth.user.id)
    .first();

  if (!debt) return errorJson('Data hutang/piutang tidak ditemukan.', 404);

  const payments = await env.DB.prepare(
    `SELECT p.id, p.debt_id, p.wallet_id, p.amount, p.paid_date, p.note, p.created_at, w.name AS wallet_name
     FROM debt_payments p
     LEFT JOIN wallets w ON w.id = p.wallet_id
     WHERE p.debt_id = ? AND p.user_id = ?
     ORDER BY p.paid_date DESC, p.created_at DESC`
  )
    .bind(params.id, auth.user.id)
    .all();

  return json({ debt, payments: payments.results ?? [] });
};

interface UpdateDebtBody {
  person_name?: string;
  amount?: number;
  due_date?: string | null;
  note?: string;
}

export const onRequestPut: PagesFunction<Env, 'id'> = async ({ request, env, params }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const existing = await env.DB.prepare(
    'SELECT id, paid_amount FROM debts WHERE id = ? AND user_id = ?'
  )
    .bind(params.id, auth.user.id)
    .first<{ id: string; paid_amount: number }>();

  if (!existing) return errorJson('Data hutang/piutang tidak ditemukan.', 404);

  const body = await readJson<UpdateDebtBody>(request);
  const personName = cleanText(body?.person_name, 80);
  const amount = body?.amount;
  const dueDate = body?.due_date ? cleanText(body.due_date, 10) : null;
  const note = cleanText(body?.note, 300);

  if (!personName) return errorJson('Nama orang/pihak wajib diisi.');
  if (!isPositiveInt(amount)) return errorJson('Nominal harus lebih dari 0.');
  if (amount < existing.paid_amount) {
    return errorJson('Total nominal tidak boleh lebih kecil dari jumlah yang sudah terbayar.');
  }
  if (dueDate && !isValidDate(dueDate)) return errorJson('Tanggal jatuh tempo tidak valid.');

  const status = existing.paid_amount >= amount ? 'paid' : existing.paid_amount > 0 ? 'partial' : 'unpaid';

  await env.DB.prepare(
    'UPDATE debts SET person_name = ?, amount = ?, due_date = ?, note = ?, status = ? WHERE id = ? AND user_id = ?'
  )
    .bind(personName, amount, dueDate, note, status, params.id, auth.user.id)
    .run();

  return json({ ok: true });
};

export const onRequestPatch: PagesFunction<Env, 'id'> = async ({ request, env, params }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const existing = await env.DB.prepare(
    'SELECT id, amount, paid_amount, status FROM debts WHERE id = ? AND user_id = ?'
  )
    .bind(params.id, auth.user.id)
    .first<{ id: string; amount: number; paid_amount: number; status: string }>();

  if (!existing) return errorJson('Data hutang/piutang tidak ditemukan.', 404);

  const body = await readJson<{ status?: string }>(request);
  const nextStatus = body?.status;
  if (nextStatus !== 'unpaid' && nextStatus !== 'partial' && nextStatus !== 'paid') {
    return errorJson('Status tidak valid.');
  }

  let nextPaid = existing.paid_amount;
  if (nextStatus === 'paid') {
    nextPaid = existing.amount;
  } else if (nextStatus === 'unpaid') {
    nextPaid = 0;
  } else if (nextStatus === 'partial' && existing.paid_amount >= existing.amount) {
    nextPaid = Math.max(0, existing.amount - 1);
  }

  await env.DB.prepare(
    'UPDATE debts SET status = ?, paid_amount = ? WHERE id = ? AND user_id = ?'
  )
    .bind(nextStatus, nextPaid, params.id, auth.user.id)
    .run();

  return json({ ok: true, status: nextStatus, paid_amount: nextPaid });
};

export const onRequestDelete: PagesFunction<Env, 'id'> = async ({ request, env, params }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  // Hapus transaksi terkait pembayaran terlebih dahulu jika foreign_keys belum aktif di koneksi tertentu
  const payments = await env.DB.prepare('SELECT id FROM debt_payments WHERE debt_id = ? AND user_id = ?')
    .bind(params.id, auth.user.id)
    .all<{ id: string }>();

  const stmts: D1PreparedStatement[] = [];
  for (const p of payments.results ?? []) {
    stmts.push(
      env.DB.prepare('DELETE FROM transactions WHERE debt_payment_id = ? AND user_id = ?').bind(p.id, auth.user.id)
    );
  }
  stmts.push(env.DB.prepare('DELETE FROM debt_payments WHERE debt_id = ? AND user_id = ?').bind(params.id, auth.user.id));
  stmts.push(env.DB.prepare('DELETE FROM debts WHERE id = ? AND user_id = ?').bind(params.id, auth.user.id));

  await env.DB.batch(stmts);
  return json({ ok: true });
};
