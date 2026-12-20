import { requireUser } from '../../_lib/auth';
import { errorJson, json, readJson } from '../../_lib/http';
import type { Env } from '../../_lib/types';

interface ReorderItem {
  id: string;
  sort_order: number;
  status?: 'unpaid' | 'partial' | 'paid';
}

interface ReorderBody {
  items?: ReorderItem[];
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const body = await readJson<ReorderBody>(request);
  const items = body?.items;
  if (!Array.isArray(items) || items.length === 0) {
    return errorJson('Daftar urutan tidak valid.');
  }
  if (items.length > 500) {
    return errorJson('Terlalu banyak item dalam satu permintaan.');
  }

  const stmts: D1PreparedStatement[] = [];
  for (const item of items) {
    if (!item || typeof item.id !== 'string' || !Number.isInteger(item.sort_order)) {
      continue;
    }

    if (item.status === 'paid') {
      stmts.push(
        env.DB.prepare(
          'UPDATE debts SET sort_order = ?, status = ?, paid_amount = amount WHERE id = ? AND user_id = ?'
        ).bind(item.sort_order, 'paid', item.id, auth.user.id)
      );
    } else if (item.status === 'unpaid') {
      stmts.push(
        env.DB.prepare(
          'UPDATE debts SET sort_order = ?, status = ?, paid_amount = 0 WHERE id = ? AND user_id = ?'
        ).bind(item.sort_order, 'unpaid', item.id, auth.user.id)
      );
    } else if (item.status === 'partial') {
      stmts.push(
        env.DB.prepare(
          `UPDATE debts
           SET sort_order = ?,
               status = 'partial',
               paid_amount = CASE WHEN paid_amount >= amount THEN MAX(0, amount - 1) ELSE paid_amount END
           WHERE id = ? AND user_id = ?`
        ).bind(item.sort_order, item.id, auth.user.id)
      );
    } else {
      stmts.push(
        env.DB.prepare('UPDATE debts SET sort_order = ? WHERE id = ? AND user_id = ?').bind(
          item.sort_order,
          item.id,
          auth.user.id
        )
      );
    }
  }

  if (stmts.length > 0) {
    await env.DB.batch(stmts);
  }

  return json({ ok: true });
};
