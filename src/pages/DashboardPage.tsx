import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  HandCoins,
  Printer,
  Receipt,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../lib/api';
import {
  currentMonthISO,
  daysUntil,
  formatDateShort,
  formatMonthLabel,
  formatMonthShort,
  formatRupiah,
  formatRupiahShort,
  isOverdue,
  shiftMonth,
} from '../lib/format';
import { getCategoryIcon } from '../lib/icons';
import { usePrivacy } from '../context/PrivacyContext';
import { useTheme } from '../context/ThemeContext';
import type { BudgetItem, DashboardData } from '../types';
import { Select } from '../components/Select';
import { EmptyState, ErrorBanner } from '../components/StateViews';

export function DashboardPage() {
  const { theme } = useTheme();
  const { hidden: privacyHidden, toggleHidden: togglePrivacy, mask } = usePrivacy();
  const [month, setMonth] = useState(currentMonthISO());
  const [walletId, setWalletId] = useState('');
  const [data, setData] = useState<DashboardData | null>(null);
  const [budgets, setBudgets] = useState<BudgetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ month });
      if (walletId) params.set('walletId', walletId);
      const [res, budgetRes] = await Promise.all([
        api<DashboardData>(`/api/dashboard?${params.toString()}`),
        api<{ budgets: BudgetItem[] }>(`/api/budgets?month=${month}`).catch(() => ({ budgets: [] })),
      ]);
      setData(res);
      setBudgets(budgetRes.budgets ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat ringkasan.');
    } finally {
      setLoading(false);
    }
  }, [month, walletId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const handler = () => load();
    window.addEventListener('catatuang:refresh', handler);
    return () => window.removeEventListener('catatuang:refresh', handler);
  }, [load]);

  const incomeColor = theme === 'dark' ? '#4ADE80' : '#15803D';
  const expenseColor = theme === 'dark' ? '#F87171' : '#B91C1C';
  const gridColor = theme === 'dark' ? '#262824' : '#E5E5E0';
  const axisColor = theme === 'dark' ? '#6E6E67' : '#8C8C84';

  const netMonth = (data?.monthIncome ?? 0) - (data?.monthExpense ?? 0);
  const totalExpenseCat = (data?.expenseByCategory ?? []).reduce((s, c) => s + Number(c.total), 0);

  return (
    <div className="space-y-6">
      {/* Print-only report header */}
      <div className="hidden border-b border-(--border-hairline) pb-3 print:block">
        <h1 className="text-xl font-bold">Laporan Keuangan CatatUang</h1>
        <p className="text-xs text-(--text-secondary)">
          Periode: {formatMonthLabel(month)}
          {walletId ? ` · Dompet: ${data?.wallets.find((w) => w.id === walletId)?.name ?? ''}` : ' · Semua Dompet'}
        </p>
      </div>

      {/* Header & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] md:text-[22px]">Ringkasan</h1>
          <p className="text-xs text-(--text-secondary)">Posisi saldo, arus kas, dan tagihan aktif</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={togglePrivacy}
            title={privacyHidden ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
            aria-label={privacyHidden ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
            aria-pressed={privacyHidden}
            className="btn-secondary min-h-9! px-2.5 text-xs"
          >
            {privacyHidden ? <EyeOff className="h-4 w-4" strokeWidth={1.75} /> : <Eye className="h-4 w-4" strokeWidth={1.75} />}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            title="Cetak / Export PDF"
            aria-label="Cetak laporan bulanan ke PDF"
            className="btn-secondary min-h-9! px-2.5 text-xs"
          >
            <Printer className="h-4 w-4" strokeWidth={1.75} />
            <span className="hidden sm:inline">PDF</span>
          </button>

          {(data?.wallets ?? []).length > 0 && (
            <Select
              value={walletId}
              onChange={setWalletId}
              ariaLabel="Filter dompet"
              className="min-w-36"
              buttonClassName="min-h-9! text-xs font-medium"
              options={[
                { value: '', label: 'Semua dompet' },
                ...(data?.wallets ?? []).map((w) => ({ value: w.id, label: w.name })),
              ]}
            />
          )}

          <div className="inline-flex items-center rounded-lg border border-(--border-hairline) bg-(--bg-surface)">
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
              aria-label="Bulan sebelumnya"
              className="flex h-9 w-9 items-center justify-center rounded-l-lg text-(--text-secondary) hover:bg-(--bg-subtle) hover:text-(--text-primary)"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <span className="min-w-30.5 px-2 text-center text-xs font-semibold tabular-nums">
              {formatMonthLabel(month)}
            </span>
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              aria-label="Bulan berikutnya"
              className="flex h-9 w-9 items-center justify-center rounded-r-lg text-(--text-secondary) hover:bg-(--bg-subtle) hover:text-(--text-primary)"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {/* Hero Saldo + 4 Metric */}
      {loading && !data ? (
        <div className="space-y-4">
          <div className="ledger-card h-28 animate-pulse bg-(--bg-subtle)" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="ledger-card h-24 animate-pulse bg-(--bg-subtle)" />
            ))}
          </div>
        </div>
      ) : (
        <>
          <section className="animate-card-in ledger-card p-5 md:p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-(--text-muted)">
                  {walletId
                    ? `Saldo ${data?.wallets.find((w) => w.id === walletId)?.name ?? 'Dompet'}`
                    : 'Total Saldo Dompet'}
                </p>
                <p className="mt-2 text-[30px] font-semibold leading-none tracking-[-0.03em] tabular-nums md:text-[36px]">
                  {mask(formatRupiah(data?.totalBalance ?? 0))}
                </p>
                <p className="mt-2 text-xs text-(--text-secondary)">
                  Selisih bulan ini:{' '}
                  <span
                    className={`font-semibold tabular-nums ${
                      netMonth >= 0 ? 'text-(--income)' : 'text-(--expense)'
                    }`}
                  >
                    {mask(formatRupiah(netMonth, { signed: true }))}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(data?.wallets ?? []).slice(0, 4).map((w) => {
                  const selected = walletId === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setWalletId((prev) => (prev === w.id ? '' : w.id))}
                      aria-pressed={selected}
                      className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                        selected
                          ? 'bg-(--bg-surface) ring-2 ring-(--accent)'
                          : 'bg-(--bg-subtle) hover:opacity-85'
                      }`}
                    >
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: w.color }} />
                      <span className="text-(--text-secondary)">{w.name}</span>
                      <span className="font-semibold tabular-nums">
                        {privacyHidden ? '••••' : formatRupiahShort(w.balance)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard
              label="Pemasukan"
              value={mask(formatRupiah(data?.monthIncome ?? 0))}
              tone="income"
              icon={ArrowDownLeft}
              delayMs={40}
            />
            <KpiCard
              label="Pengeluaran"
              value={mask(formatRupiah(data?.monthExpense ?? 0))}
              tone="expense"
              icon={ArrowUpRight}
              delayMs={90}
            />
            <KpiCard
              label="Sisa Hutang"
              value={mask(formatRupiah(data?.totalDebt ?? 0))}
              tone={data && data.totalDebt > 0 ? 'expense' : 'neutral'}
              icon={HandCoins}
              delayMs={140}
            />
            <KpiCard
              label="Total Piutang"
              value={mask(formatRupiah(data?.totalReceivable ?? 0))}
              tone={data && data.totalReceivable > 0 ? 'warning' : 'neutral'}
              icon={Clock}
              delayMs={190}
            />
          </section>

          {/* Chart & Breakdown */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="ledger-card p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Arus Kas 6 Bulan</h2>
                <div className="flex items-center gap-3 text-[11px] font-medium text-(--text-secondary)">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: incomeColor }} />
                    Masuk
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: expenseColor }} />
                    Keluar
                  </span>
                </div>
              </div>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={(data?.cashflowTrend ?? []).map((item) => ({
                      ...item,
                      label: formatMonthShort(item.month),
                    }))}
                    margin={{ top: 4, right: 4, left: -12, bottom: 0 }}
                    barGap={4}
                  >
                    <CartesianGrid stroke={gridColor} vertical={false} />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: axisColor, fontSize: 11 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => formatRupiahShort(Number(v))}
                      tick={{ fill: axisColor, fontSize: 11 }}
                    />
                    <Tooltip
                      cursor={{ fill: theme === 'dark' ? '#1E201D' : '#EFEFEA', opacity: 0.6 }}
                      contentStyle={{
                        backgroundColor: theme === 'dark' ? '#161715' : '#FFFFFF',
                        border: `1px solid ${gridColor}`,
                        borderRadius: '10px',
                        fontSize: '12px',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                      formatter={(value, name) => [
                        mask(formatRupiah(Number(value ?? 0))),
                        name === 'income' ? 'Pemasukan' : 'Pengeluaran',
                      ]}
                    />
                    <Bar dataKey="income" fill={incomeColor} radius={[4, 4, 0, 0]} maxBarSize={24} />
                    <Bar dataKey="expense" fill={expenseColor} radius={[4, 4, 0, 0]} maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="ledger-card p-5">
              <h2 className="mb-4 text-sm font-semibold">Pengeluaran per Kategori</h2>
              {(data?.expenseByCategory ?? []).length === 0 ? (
                <EmptyState icon={Receipt} title="Belum ada pengeluaran" description="Di bulan ini." />
              ) : (
                <div className="space-y-3.5">
                  {(data?.expenseByCategory ?? []).map((cat) => {
                    const pct = totalExpenseCat > 0 ? Math.round((cat.total / totalExpenseCat) * 100) : 0;
                    return (
                      <div key={cat.name} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-medium text-(--text-primary)">{cat.name}</span>
                          <span className="shrink-0 tabular-nums text-(--text-secondary)">
                            {privacyHidden ? '••••' : formatRupiahShort(cat.total)} · {pct}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-(--bg-subtle)">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${pct}%`, backgroundColor: cat.color || expenseColor }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Budget Bulanan Widget */}
          {budgets.length > 0 && (
            <section className="ledger-card p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">Anggaran Bulan Ini</h2>
                  <p className="text-[11px] text-(--text-muted)">Pemakaian target pengeluaran per kategori</p>
                </div>
                <Link to="/dompet" className="print:hidden text-xs font-medium text-(--accent) hover:underline">
                  Atur anggaran
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {budgets.map((b) => {
                  const rawPct = b.amount > 0 ? Math.round((b.spent / b.amount) * 100) : 0;
                  const barPct = Math.min(100, rawPct);
                  const barColor =
                    rawPct >= 100 ? 'var(--expense)' : rawPct >= 80 ? 'var(--warning)' : 'var(--income)';
                  const textTone =
                    rawPct >= 100
                      ? 'text-(--expense)'
                      : rawPct >= 80
                      ? 'text-(--warning)'
                      : 'text-(--text-secondary)';
                  return (
                    <div key={b.id} className="rounded-lg bg-(--bg-subtle)/50 p-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-semibold text-(--text-primary)">{b.category_name}</span>
                        <span className={`shrink-0 font-semibold tabular-nums ${textTone}`}>{rawPct}%</span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-(--bg-surface)">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${barPct}%`, backgroundColor: barColor }}
                        />
                      </div>
                      <p className="mt-1.5 text-[11px] text-(--text-muted) tabular-nums">
                        {mask(formatRupiah(b.spent))} / {mask(formatRupiah(b.amount))}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Recent Transactions & Due Soon Debts */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="ledger-card overflow-hidden lg:col-span-2">
              <div className="flex items-center justify-between border-b border-(--border-hairline) px-5 py-3.5">
                <h2 className="text-sm font-semibold">Transaksi Terakhir</h2>
                <Link to="/transaksi" className="text-xs font-medium text-(--accent) hover:underline">
                  Lihat semua
                </Link>
              </div>
              {(data?.recentTransactions ?? []).length === 0 ? (
                <EmptyState
                  icon={ArrowLeftRight}
                  title="Belum ada transaksi"
                  description="Tekan tombol Catat Transaksi untuk mulai mencatat arus kas."
                />
              ) : (
                <div className="divide-y divide-(--border-hairline)">
                  {(data?.recentTransactions ?? []).map((tx) => {
                    const Icon = tx.type === 'transfer' ? ArrowLeftRight : getCategoryIcon(tx.category_icon);
                    const amountClass =
                      tx.type === 'income'
                        ? 'text-(--income)'
                        : tx.type === 'expense'
                        ? 'text-(--text-primary)'
                        : 'text-(--neutral)';
                    return (
                      <div key={tx.id} className="flex items-center gap-3 px-5 py-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-(--bg-subtle) text-(--text-secondary)">
                          <Icon className="h-4 w-4" strokeWidth={1.75} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {tx.description ||
                              (tx.type === 'transfer'
                                ? `Transfer ke ${tx.to_wallet_name}`
                                : tx.category_name || 'Transaksi')}
                          </p>
                          <p className="truncate text-xs text-(--text-muted)">
                            {formatDateShort(tx.tx_date)} ·{' '}
                            {tx.type === 'transfer'
                              ? `${tx.wallet_name} → ${tx.to_wallet_name}`
                              : `${tx.wallet_name}${tx.category_name ? ` · ${tx.category_name}` : ''}`}
                          </p>
                        </div>
                        <span className={`shrink-0 text-sm font-semibold tabular-nums ${amountClass}`}>
                          {mask(
                            tx.type === 'income'
                              ? formatRupiah(tx.amount, { signed: true, positive: true })
                              : tx.type === 'expense'
                              ? formatRupiah(tx.amount, { signed: true, positive: false })
                              : formatRupiah(tx.amount)
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="ledger-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-(--border-hairline) px-5 py-3.5">
                <h2 className="text-sm font-semibold">Jatuh Tempo Terdekat</h2>
                <Link to="/hutang" className="text-xs font-medium text-(--accent) hover:underline">
                  Kelola
                </Link>
              </div>
              {(data?.dueSoon ?? []).length === 0 ? (
                <EmptyState
                  icon={HandCoins}
                  title="Tidak ada jatuh tempo"
                  description="Semua hutang & piutang bertanggal sudah aman."
                />
              ) : (
                <div className="divide-y divide-(--border-hairline)">
                  {(data?.dueSoon ?? []).map((item) => {
                    const remaining = item.amount - item.paid_amount;
                    const overdue = isOverdue(item.due_date, item.status);
                    const days = daysUntil(item.due_date);
                    return (
                      <div key={item.id} className="px-5 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-medium">{item.person_name}</p>
                          <span
                            className={`shrink-0 text-xs font-semibold tabular-nums ${
                              item.direction === 'debt' ? 'text-(--expense)' : 'text-(--income)'
                            }`}
                          >
                            {mask(formatRupiah(remaining))}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-(--text-muted)">
                            {item.direction === 'debt' ? 'Hutang saya' : 'Piutang'}
                          </span>
                          <span
                            className={`font-medium tabular-nums ${
                              overdue
                                ? 'text-(--expense)'
                                : days <= 7
                                ? 'text-(--warning)'
                                : 'text-(--text-muted)'
                            }`}
                          >
                            {overdue
                              ? `Lewat ${Math.abs(days)} hari`
                              : days === 0
                              ? 'Hari ini'
                              : `${days} hari lagi`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  tone,
  icon: Icon,
  delayMs = 0,
}: {
  label: string;
  value: string;
  tone: 'income' | 'expense' | 'warning' | 'neutral';
  icon: typeof ArrowDownLeft;
  delayMs?: number;
}) {
  const toneClass =
    tone === 'income'
      ? 'text-(--income)'
      : tone === 'expense'
      ? 'text-(--expense)'
      : tone === 'warning'
      ? 'text-(--warning)'
      : 'text-(--text-secondary)';

  return (
    <div
      className="animate-card-in ledger-card p-4 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-(--text-muted)/45"
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-[0.04em] text-(--text-muted)">
          {label}
        </span>
        <Icon className={`h-4 w-4 ${toneClass}`} strokeWidth={1.75} />
      </div>
      <p className={`mt-2.5 text-lg font-semibold tracking-[-0.02em] tabular-nums ${toneClass}`}>{value}</p>
    </div>
  );
}
