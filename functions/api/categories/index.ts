import { requireUser } from '../../_lib/auth';
import { cleanText, errorJson, json, readJson } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const result = await env.DB.prepare(
    'SELECT id, name, type, icon, color, created_at FROM categories WHERE user_id = ? ORDER BY type ASC, name ASC'
  )
    .bind(auth.user.id)
    .all();

  return json({ categories: result.results ?? [] });
};

interface CreateCategoryBody {
  name?: string;
  type?: 'income' | 'expense';
  icon?: string;
  color?: string;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const body = await readJson<CreateCategoryBody>(request);
  const name = cleanText(body?.name, 50);
  const type = body?.type;
  const icon = cleanText(body?.icon, 40) || 'Tag';
  const color = cleanText(body?.color, 20) || '#5E5E58';

  if (!name) return errorJson('Nama kategori wajib diisi.');
  if (type !== 'income' && type !== 'expense') return errorJson('Tipe kategori tidak valid.');

  const id = crypto.randomUUID();
  await env.DB.prepare(
    'INSERT INTO categories (id, user_id, name, type, icon, color) VALUES (?, ?, ?, ?, ?, ?)'
  )
    .bind(id, auth.user.id, name, type, icon, color)
    .run();

  return json({ category: { id, name, type, icon, color } }, 201);
};
