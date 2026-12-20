import { requireUser } from '../../_lib/auth';
import { cleanText, errorJson, json, readJson } from '../../_lib/http';
import type { Env } from '../../_lib/types';

interface UpdateCategoryBody {
  name?: string;
  type?: 'income' | 'expense';
  icon?: string;
  color?: string;
}

export const onRequestPut: PagesFunction<Env, 'id'> = async ({ request, env, params }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const existing = await env.DB.prepare('SELECT id FROM categories WHERE id = ? AND user_id = ?')
    .bind(params.id, auth.user.id)
    .first();
  if (!existing) return errorJson('Kategori tidak ditemukan.', 404);

  const body = await readJson<UpdateCategoryBody>(request);
  const name = cleanText(body?.name, 50);
  const type = body?.type;
  const icon = cleanText(body?.icon, 40) || 'Tag';
  const color = cleanText(body?.color, 20) || '#5E5E58';

  if (!name) return errorJson('Nama kategori wajib diisi.');
  if (type !== 'income' && type !== 'expense') return errorJson('Tipe kategori tidak valid.');

  await env.DB.prepare(
    'UPDATE categories SET name = ?, type = ?, icon = ?, color = ? WHERE id = ? AND user_id = ?'
  )
    .bind(name, type, icon, color, params.id, auth.user.id)
    .run();

  return json({ ok: true });
};

export const onRequestDelete: PagesFunction<Env, 'id'> = async ({ request, env, params }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const res = await env.DB.prepare('DELETE FROM categories WHERE id = ? AND user_id = ?')
    .bind(params.id, auth.user.id)
    .run();

  if ((res.meta?.changes ?? 0) === 0) {
    return errorJson('Kategori tidak ditemukan.', 404);
  }
  return json({ ok: true });
};
