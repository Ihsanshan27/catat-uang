import { requireUser } from '../../_lib/auth';
import { cleanText, errorJson, json, readJson } from '../../_lib/http';
import type { Env } from '../../_lib/types';

interface UpdateProfileBody {
  name?: string;
}

export const onRequestPut: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const body = await readJson<UpdateProfileBody>(request);
  const name = cleanText(body?.name, 80);

  if (!name) {
    return errorJson('Nama tidak boleh kosong.');
  }

  await env.DB.prepare('UPDATE users SET name = ? WHERE id = ?').bind(name, auth.user.id).run();

  return json({
    user: {
      id: auth.user.id,
      email: auth.user.email,
      name,
    },
  });
};
