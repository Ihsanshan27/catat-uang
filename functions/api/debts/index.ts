import { requireUser } from '../../_lib/auth';
import { cleanText, errorJson, isPositiveInt, isValidDate, json, readJson } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const url = new URL(request.url);
  const direction = url.searchParams.get('direction'); // debt | receivable
  const conditions = ['d.user_id = ?'];
  const binds: string[] = [auth.user.id];

  if (direction === 'debt' || direction === 'receivable') {
    conditions.push('d.direction = ?');
    binds.push(direction);
  }

  const debtsRes = await env.DB.prepare(
    `SELECT d.id, d.direction, d.person_name, d.amount, d.paid_amount, d.due_date, d.note, d.status, d.sort_order, d.created_at
     FROM debts d
     WHERE ${conditions.join(' AND ')}
     ORDER BY
       d.sort_order ASC,
       CASE d.status WHEN 'paid' THEN 1 ELSE 0 END ASC,
       CASE WHEN d.due_date IS NULL THEN 1 ELSE 0 END ASC,
       d.due_date ASC,
       d.created_at DESC`
  )
    .bind(...binds)
    .all();

  return json({ debts: debtsRes.results ?? [] });
};

interface CreateDebtBody {
  direction?: 'debt' | 'receivable';
  person_name?: string;
  amount?: number;
  due_date?: string | null;
  note?: string;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const body = await readJson<CreateDebtBody>(request);
  const direction = body?.direction;
  const personName = cleanText(body?.person_name, 80);
  const amount = body?.amount;
  const dueDate = body?.due_date ? cleanText(body.due_date, 10) : null;
  const note = cleanText(body?.note, 300);

  if (direction !== 'debt' && direction !== 'receivable') {
    return errorJson('Tipe harus hutang atau piutang.');
  }
  if (!personName) return errorJson('Nama orang/pihak wajib diisi.');
  if (!isPositiveInt(amount)) return errorJson('Nominal harus lebih dari 0.');
  if (dueDate && !isValidDate(dueDate)) return errorJson('Format tanggal jatuh tempo tidak valid.');

  const id = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO debts (id, user_id, direction, person_name, amount, paid_amount, due_date, note, status)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?, 'unpaid')`
  )
    .bind(id, auth.user.id, direction, personName, amount, dueDate, note)
    .run();

  return json({ id }, 201);
};
