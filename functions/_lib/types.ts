export interface Env {
  DB: D1Database;
  ALLOW_REGISTRATION?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export type CFContext<P extends Record<string, string> = Record<string, string>> = EventContext<
  Env,
  keyof P & string,
  unknown
>;
