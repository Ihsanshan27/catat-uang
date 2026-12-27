import { requireUser } from '../../_lib/auth';
import { errorJson, json } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestDelete: PagesFunction<Env, 'id'> = async ({ request, env, params }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const res = await env.DB.prepare('DELETE FROM recurring_transactions WHERE id = ? AND user_id = ?')
    .bind(params.id, auth.user.id)
    .run();

  if ((res.meta?.changes ?? 0) === 0) {
    return errorJson('Template berulang tidak ditemukan.', 404);
  }
  return json({ ok: true });
};
