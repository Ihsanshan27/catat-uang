import { getSessionUser } from '../../_lib/auth';
import { json } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getSessionUser(env, request);
  return json({
    user,
    allowRegistration: env.ALLOW_REGISTRATION === 'true',
  });
};
