import { requireUser } from '../_lib/auth';
import { json } from '../_lib/http';
import type { Env } from '../_lib/types';

function getLastNMonths(baseMonth: string, count: number): string[] {
  const [y, m] = baseMonth.split('-').map(Number);
  const list: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    const yy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    list.push(`${yy}-${mm}`);
  }
  return list;
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireUser(env, request);
  if (auth.response) return auth.response;

  const url = new URL(request.url);
  const today = new Date().toISOString().slice(0, 10);
  const monthParam = url.searchParams.get('month');
  const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : today.slice(0, 7);
  const walletIdParam = url.searchParams.get('walletId') || '';

  const walletsRes = await env.DB.prepare(
    `SELECT
       w.id, w.name, w.type, w.color,
       w.initial_balance
         + COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.user_id = w.user_id AND t.wallet_id = w.id AND t.type = 'income'), 0)
         - COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.user_id = w.user_id AND t.wallet_id = w.id AND t.type = 'expense'), 0)
         - COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.user_id = w.user_id AND t.wallet_id = w.id AND t.type = 'transfer'), 0)
         + COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.user_id = w.user_id AND t.to_wallet_id = w.id AND t.type = 'transfer'), 0)
         AS balance
     FROM wallets w
     WHERE w.user_id = ? AND w.is_archived = 0
     ORDER BY w.created_at ASC`
  )
    .bind(auth.user.id)
    .all<{ id: string; name: string; type: string; color: string; balance: number }>();

  const wallets = walletsRes.results ?? [];
  const selectedWallet = walletIdParam ? wallets.find((w) => w.id === walletIdParam) : undefined;
  const activeWalletId = selectedWallet?.id ?? null;
  const totalBalance = selectedWallet
    ? Number(selectedWallet.balance ?? 0)
    : wallets.reduce((sum, w) => sum + Number(w.balance ?? 0), 0);

  const monthTotals = await env.DB.prepare(
    `SELECT
       COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
       COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
     FROM transactions
     WHERE user_id = ? AND strftime('%Y-%m', tx_date) = ?${activeWalletId ? ' AND wallet_id = ?' : ''}`
  )
    .bind(...(activeWalletId ? [auth.user.id, month, activeWalletId] : [auth.user.id, month]))
    .first<{ income: number; expense: number }>();

  const debtTotals = await env.DB.prepare(
    `SELECT
       COALESCE(SUM(CASE WHEN direction = 'debt' AND status != 'paid' THEN amount - paid_amount ELSE 0 END), 0) AS total_debt,
       COALESCE(SUM(CASE WHEN direction = 'receivable' AND status != 'paid' THEN amount - paid_amount ELSE 0 END), 0) AS total_receivable
     FROM debts
     WHERE user_id = ?`
  )
    .bind(auth.user.id)
    .first<{ total_debt: number; total_receivable: number }>();

  const dueSoonRes = await env.DB.prepare(
    `SELECT id, direction, person_name, amount, paid_amount, due_date, status
     FROM debts
     WHERE user_id = ? AND status != 'paid' AND due_date IS NOT NULL
     ORDER BY due_date ASC
     LIMIT 5`
  )
    .bind(auth.user.id)
    .all();

  const months = getLastNMonths(month, 6);
  const trendRes = await env.DB.prepare(
    `SELECT
       strftime('%Y-%m', tx_date) AS ym,
       COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
       COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
     FROM transactions
     WHERE user_id = ? AND strftime('%Y-%m', tx_date) >= ? AND strftime('%Y-%m', tx_date) <= ?${activeWalletId ? ' AND wallet_id = ?' : ''}
     GROUP BY ym`
  )
    .bind(
      ...(activeWalletId
        ? [auth.user.id, months[0], months[months.length - 1], activeWalletId]
        : [auth.user.id, months[0], months[months.length - 1]])
    )
    .all<{ ym: string; income: number; expense: number }>();

  const trendMap = new Map((trendRes.results ?? []).map((r) => [r.ym, r]));
  const cashflowTrend = months.map((ym) => ({
    month: ym,
    income: Number(trendMap.get(ym)?.income ?? 0),
    expense: Number(trendMap.get(ym)?.expense ?? 0),
  }));

  const expenseByCategoryRes = await env.DB.prepare(
    `SELECT
       COALESCE(c.name, 'Tanpa Kategori') AS name,
       COALESCE(c.color, '#5E5E58') AS color,
       SUM(t.amount) AS total
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE t.user_id = ? AND t.type = 'expense' AND strftime('%Y-%m', t.tx_date) = ?${activeWalletId ? ' AND t.wallet_id = ?' : ''}
     GROUP BY COALESCE(c.id, 'uncategorized')
     ORDER BY total DESC
     LIMIT 6`
  )
    .bind(...(activeWalletId ? [auth.user.id, month, activeWalletId] : [auth.user.id, month]))
    .all<{ name: string; color: string; total: number }>();

  const recentTxRes = await env.DB.prepare(
    `SELECT
       t.id, t.type, t.amount, t.description, t.tx_date,
       w.name AS wallet_name, tw.name AS to_wallet_name,
       c.name AS category_name, c.icon AS category_icon
     FROM transactions t
     INNER JOIN wallets w ON w.id = t.wallet_id
     LEFT JOIN wallets tw ON tw.id = t.to_wallet_id
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE t.user_id = ?${activeWalletId ? ' AND (t.wallet_id = ? OR t.to_wallet_id = ?)' : ''}
     ORDER BY t.tx_date DESC, t.created_at DESC
     LIMIT 7`
  )
    .bind(...(activeWalletId ? [auth.user.id, activeWalletId, activeWalletId] : [auth.user.id]))
    .all();

  return json({
    month,
    totalBalance,
    monthIncome: Number(monthTotals?.income ?? 0),
    monthExpense: Number(monthTotals?.expense ?? 0),
    totalDebt: Number(debtTotals?.total_debt ?? 0),
    totalReceivable: Number(debtTotals?.total_receivable ?? 0),
    wallets,
    dueSoon: dueSoonRes.results ?? [],
    cashflowTrend,
    expenseByCategory: expenseByCategoryRes.results ?? [],
    recentTransactions: recentTxRes.results ?? [],
  });
};
