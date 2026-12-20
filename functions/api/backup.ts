import { requireUser } from '../_lib/auth';
import { errorJson, json, readJson } from '../_lib/http';
import type { Env } from '../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const [wallets, categories, debts, debtPayments, transactions] = await Promise.all([
    env.DB.prepare('SELECT id, name, type, initial_balance, color, is_archived, created_at FROM wallets WHERE user_id = ?')
      .bind(auth.user.id)
      .all(),
    env.DB.prepare('SELECT id, name, type, icon, color, created_at FROM categories WHERE user_id = ?')
      .bind(auth.user.id)
      .all(),
    env.DB.prepare(
      'SELECT id, direction, person_name, amount, paid_amount, due_date, note, status, created_at FROM debts WHERE user_id = ?'
    )
      .bind(auth.user.id)
      .all(),
    env.DB.prepare(
      'SELECT id, debt_id, wallet_id, amount, paid_date, note, created_at FROM debt_payments WHERE user_id = ?'
    )
      .bind(auth.user.id)
      .all(),
    env.DB.prepare(
      'SELECT id, wallet_id, to_wallet_id, category_id, type, amount, description, tx_date, debt_payment_id, created_at FROM transactions WHERE user_id = ?'
    )
      .bind(auth.user.id)
      .all(),
  ]);

  return json({
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      wallets: wallets.results ?? [],
      categories: categories.results ?? [],
      debts: debts.results ?? [],
      debt_payments: debtPayments.results ?? [],
      transactions: transactions.results ?? [],
    },
  });
};

interface BackupPayload {
  version?: number;
  data?: {
    wallets?: Array<{ id: string; name: string; type: string; initial_balance: number; color: string; is_archived?: number }>;
    categories?: Array<{ id: string; name: string; type: string; icon: string; color: string }>;
    debts?: Array<{
      id: string;
      direction: string;
      person_name: string;
      amount: number;
      paid_amount: number;
      due_date: string | null;
      note: string;
      status: string;
    }>;
    debt_payments?: Array<{
      id: string;
      debt_id: string;
      wallet_id: string | null;
      amount: number;
      paid_date: string;
      note: string;
    }>;
    transactions?: Array<{
      id: string;
      wallet_id: string;
      to_wallet_id: string | null;
      category_id: string | null;
      type: string;
      amount: number;
      description: string;
      tx_date: string;
      debt_payment_id: string | null;
    }>;
  };
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const body = await readJson<BackupPayload>(request);
  if (!body?.data || !Array.isArray(body.data.wallets)) {
    return errorJson('Format file backup JSON tidak valid.');
  }

  const d = body.data;
  const stmts: D1PreparedStatement[] = [
    env.DB.prepare('DELETE FROM transactions WHERE user_id = ?').bind(auth.user.id),
    env.DB.prepare('DELETE FROM debt_payments WHERE user_id = ?').bind(auth.user.id),
    env.DB.prepare('DELETE FROM debts WHERE user_id = ?').bind(auth.user.id),
    env.DB.prepare('DELETE FROM categories WHERE user_id = ?').bind(auth.user.id),
    env.DB.prepare('DELETE FROM wallets WHERE user_id = ?').bind(auth.user.id),
  ];

  // Remap IDs supaya aman jika restore ke akun berbeda atau tidak tabrakan primary key
  const walletMap = new Map<string, string>();
  const categoryMap = new Map<string, string>();
  const debtMap = new Map<string, string>();
  const paymentMap = new Map<string, string>();

  for (const w of d.wallets ?? []) {
    const newId = crypto.randomUUID();
    walletMap.set(w.id, newId);
    stmts.push(
      env.DB.prepare(
        'INSERT INTO wallets (id, user_id, name, type, initial_balance, color, is_archived) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).bind(
        newId,
        auth.user.id,
        String(w.name ?? 'Dompet').slice(0, 60),
        ['cash', 'bank', 'ewallet', 'other'].includes(w.type) ? w.type : 'other',
        Math.max(0, Math.round(Number(w.initial_balance) || 0)),
        String(w.color ?? '#14532D').slice(0, 20),
        w.is_archived ? 1 : 0
      )
    );
  }

  for (const c of d.categories ?? []) {
    const newId = crypto.randomUUID();
    categoryMap.set(c.id, newId);
    stmts.push(
      env.DB.prepare(
        'INSERT INTO categories (id, user_id, name, type, icon, color) VALUES (?, ?, ?, ?, ?, ?)'
      ).bind(
        newId,
        auth.user.id,
        String(c.name ?? 'Kategori').slice(0, 50),
        c.type === 'income' ? 'income' : 'expense',
        String(c.icon ?? 'Tag').slice(0, 40),
        String(c.color ?? '#5E5E58').slice(0, 20)
      )
    );
  }

  for (const debt of d.debts ?? []) {
    const newId = crypto.randomUUID();
    debtMap.set(debt.id, newId);
    stmts.push(
      env.DB.prepare(
        'INSERT INTO debts (id, user_id, direction, person_name, amount, paid_amount, due_date, note, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).bind(
        newId,
        auth.user.id,
        debt.direction === 'receivable' ? 'receivable' : 'debt',
        String(debt.person_name ?? 'Pihak').slice(0, 80),
        Math.max(1, Math.round(Number(debt.amount) || 1)),
        Math.max(0, Math.round(Number(debt.paid_amount) || 0)),
        debt.due_date || null,
        String(debt.note ?? '').slice(0, 300),
        ['unpaid', 'partial', 'paid'].includes(debt.status) ? debt.status : 'unpaid'
      )
    );
  }

  for (const p of d.debt_payments ?? []) {
    const mappedDebt = debtMap.get(p.debt_id);
    if (!mappedDebt) continue;
    const newId = crypto.randomUUID();
    paymentMap.set(p.id, newId);
    stmts.push(
      env.DB.prepare(
        'INSERT INTO debt_payments (id, user_id, debt_id, wallet_id, amount, paid_date, note) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).bind(
        newId,
        auth.user.id,
        mappedDebt,
        p.wallet_id ? (walletMap.get(p.wallet_id) ?? null) : null,
        Math.max(1, Math.round(Number(p.amount) || 1)),
        p.paid_date,
        String(p.note ?? '').slice(0, 200)
      )
    );
  }

  for (const t of d.transactions ?? []) {
    const mappedWallet = walletMap.get(t.wallet_id);
    if (!mappedWallet) continue;
    stmts.push(
      env.DB.prepare(
        'INSERT INTO transactions (id, user_id, wallet_id, to_wallet_id, category_id, type, amount, description, tx_date, debt_payment_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).bind(
        crypto.randomUUID(),
        auth.user.id,
        mappedWallet,
        t.to_wallet_id ? (walletMap.get(t.to_wallet_id) ?? null) : null,
        t.category_id ? (categoryMap.get(t.category_id) ?? null) : null,
        ['income', 'expense', 'transfer'].includes(t.type) ? t.type : 'expense',
        Math.max(1, Math.round(Number(t.amount) || 1)),
        String(t.description ?? '').slice(0, 200),
        t.tx_date,
        t.debt_payment_id ? (paymentMap.get(t.debt_payment_id) ?? null) : null
      )
    );
  }

  await env.DB.batch(stmts);
  return json({ ok: true });
};
