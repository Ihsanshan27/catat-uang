import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  List,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  DAY_LABELS,
  buildCalendarDays,
  currentMonthISO,
  formatDateGroup,
  formatMonthLabel,
  formatRupiah,
  formatRupiahShort,
  parseRupiahInput,
  shiftMonth,
  todayISO,
} from '../lib/format';
import { getCategoryIcon } from '../lib/icons';
import { useToast } from '../context/ToastContext';
import type { Category, Transaction, Wallet } from '../types';
import { AmountInput } from '../components/AmountInput';
import { EmptyState, ErrorBanner } from '../components/StateViews';
import { TransactionModal } from '../components/TransactionModal';

export function TransactionsPage() {
  const { toast } = useToast();
  const [month, setMonth] = useState(currentMonthISO());
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>(() => {
    try {
      return localStorage.getItem('catatuang-tx-view') === 'calendar' ? 'calendar' : 'list';
    } catch {
      return 'list';
    }
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayISO());
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [walletFilter, setWalletFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [sourceFilter, setSourceFilter] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [minAmountStr, setMinAmountStr] = useState<string>('');
  const [maxAmountStr, setMaxAmountStr] = useState<string>('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [query, setQuery] = useState('');

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const loadMeta = useCallback(async () => {
    try {
      const [wRes, cRes] = await Promise.all([
        api<{ wallets: Wallet[] }>('/api/wallets'),
        api<{ categories: Category[] }>('/api/categories'),
      ]);
      setWallets(wRes.wallets);
      setCategories(cRes.categories);
    } catch {
      // ignore meta errors
    }
  }, []);

  const hasCustomDateRange = startDate !== '' || endDate !== '';
  const advancedFilterCount =
    (startDate ? 1 : 0) +
    (endDate ? 1 : 0) +
    (minAmountStr ? 1 : 0) +
    (maxAmountStr ? 1 : 0) +
    (sourceFilter ? 1 : 0);
  const hasAnyFilter =
    query.trim() !== '' ||
    typeFilter !== '' ||
    walletFilter !== '' ||
    categoryFilter !== '' ||
    advancedFilterCount > 0;

  const resetFilters = () => {
    setQuery('');
    setTypeFilter('');
    setWalletFilter('');
    setCategoryFilter('');
    setSourceFilter('');
    setStartDate('');
    setEndDate('');
    setMinAmountStr('');
    setMaxAmountStr('');
  };

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (hasCustomDateRange) {
        if (startDate) params.set('startDate', startDate);
        if (endDate) params.set('endDate', endDate);
      } else {
        params.set('month', month);
      }
      if (typeFilter) params.set('type', typeFilter);
      if (walletFilter) params.set('walletId', walletFilter);
      if (categoryFilter) params.set('categoryId', categoryFilter);
      if (sourceFilter) params.set('source', sourceFilter);
      const minVal = parseRupiahInput(minAmountStr);
      const maxVal = parseRupiahInput(maxAmountStr);
      if (minVal > 0) params.set('minAmount', String(minVal));
      if (maxVal > 0) params.set('maxAmount', String(maxVal));
      if (query.trim()) params.set('q', query.trim());

      const res = await api<{ transactions: Transaction[] }>(`/api/transactions?${params.toString()}`);
      setTransactions(res.transactions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat transaksi.');
    } finally {
      setLoading(false);
    }
  }, [
    month,
    hasCustomDateRange,
    startDate,
    endDate,
    typeFilter,
    walletFilter,
    categoryFilter,
    sourceFilter,
    minAmountStr,
    maxAmountStr,
    query,
  ]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    const t = window.setTimeout(loadTransactions, 180);
    return () => window.clearTimeout(t);
  }, [loadTransactions]);

  useEffect(() => {
    const handler = () => loadTransactions();
    window.addEventListener('catatuang:refresh', handler);
    return () => window.removeEventListener('catatuang:refresh', handler);
  }, [loadTransactions]);

  const grouped = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of transactions) {
      const arr = map.get(tx.tx_date) ?? [];
      arr.push(tx);
      map.set(tx.tx_date, arr);
    }
    return Array.from(map.entries());
  }, [transactions]);

  const dailySummaryMap = useMemo(() => {
    const map = new Map<string, { income: number; expense: number; count: number }>();
    for (const tx of transactions) {
      const cur = map.get(tx.tx_date) ?? { income: 0, expense: 0, count: 0 };
      if (tx.type === 'income') cur.income += tx.amount;
      if (tx.type === 'expense') cur.expense += tx.amount;
      cur.count += 1;
      map.set(tx.tx_date, cur);
    }
    return map;
  }, [transactions]);

  const calendarCells = useMemo(() => buildCalendarDays(month), [month]);

  const selectedDayTransactions = useMemo(
    () => transactions.filter((tx) => tx.tx_date === selectedDate),
    [transactions, selectedDate]
  );

  const handleViewChange = (mode: 'list' | 'calendar') => {
    setViewMode(mode);
    try {
      localStorage.setItem('catatuang-tx-view', mode);
    } catch {
      // ignore storage errors
    }
    if (mode === 'calendar' && !selectedDate.startsWith(month)) {
      const today = todayISO();
      setSelectedDate(today.startsWith(month) ? today : `${month}-01`);
    }
  };

  const changeMonth = (delta: number) => {
    const next = shiftMonth(month, delta);
    setMonth(next);
    const today = todayISO();
    setSelectedDate(today.startsWith(next) ? today : `${next}-01`);
  };

  const renderTransactionRow = (tx: Transaction) => {
    const Icon = tx.type === 'transfer' ? ArrowLeftRight : getCategoryIcon(tx.category_icon);
    const amountClass =
      tx.type === 'income'
        ? 'text-(--income)'
        : tx.type === 'expense'
        ? 'text-(--text-primary)'
        : 'text-(--neutral)';

    return (
      <div key={tx.id} className="flex items-center gap-3 px-4 py-3">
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
            {tx.type === 'transfer'
              ? `${tx.wallet_name} → ${tx.to_wallet_name}`
              : `${tx.wallet_name}${tx.category_name ? ` · ${tx.category_name}` : ''}`}
            {tx.debt_payment_id ? ' · Cicilan hutang' : ''}
          </p>
        </div>
        <span className={`shrink-0 text-sm font-semibold tabular-nums ${amountClass}`}>
          {tx.type === 'income'
            ? formatRupiah(tx.amount, { signed: true, positive: true })
            : tx.type === 'expense'
            ? formatRupiah(tx.amount, { signed: true, positive: false })
            : formatRupiah(tx.amount)}
        </span>
        {!tx.debt_payment_id && (
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => {
                setEditingTx(tx);
                setModalOpen(true);
              }}
              aria-label="Edit transaksi"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-(--text-muted) hover:bg-(--bg-subtle) hover:text-(--text-primary)"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => handleDelete(tx)}
              aria-label="Hapus transaksi"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-(--text-muted) hover:bg-red-500/10 hover:text-(--expense)"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        )}
      </div>
    );
  };

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of transactions) {
      if (tx.type === 'income') income += tx.amount;
      if (tx.type === 'expense') expense += tx.amount;
    }
    return { income, expense };
  }, [transactions]);

  const handleDelete = async (tx: Transaction) => {
    if (!window.confirm('Hapus transaksi ini? Saldo dompet akan disesuaikan otomatis.')) return;
    try {
      await api(`/api/transactions/${tx.id}`, { method: 'DELETE' });
      toast('Transaksi dihapus');
      loadTransactions();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menghapus transaksi.', 'error');
    }
  };

  const handleExportCsv = () => {
    const headers = ['Tanggal', 'Tipe', 'Dompet', 'Ke Dompet', 'Kategori', 'Nominal', 'Catatan'];
    const rows = transactions.map((t) => [
      t.tx_date,
      t.type === 'income' ? 'Pemasukan' : t.type === 'expense' ? 'Pengeluaran' : 'Transfer',
      t.wallet_name,
      t.to_wallet_name ?? '',
      t.category_name ?? '',
      String(t.amount),
      `"${(t.description ?? '').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `catatuang-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] md:text-[22px]">Transaksi</h1>
          <p className="text-xs text-(--text-secondary)">Riwayat pemasukan, pengeluaran, dan transfer</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={transactions.length === 0}
            className="btn-secondary min-h-9.5! text-xs"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
            CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
            className="btn-primary min-h-9.5! text-xs"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            Tambah
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="ledger-card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className={`inline-flex items-center rounded-lg border border-(--border-hairline) bg-(--bg-canvas) ${hasCustomDateRange ? 'opacity-50' : ''}`}>
            <button
              type="button"
              onClick={() => changeMonth(-1)}
              disabled={hasCustomDateRange}
              className="flex h-9 w-9 items-center justify-center rounded-l-lg text-(--text-secondary) hover:bg-(--bg-subtle) disabled:cursor-not-allowed"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <span className="min-w-30 px-2 text-center text-xs font-semibold tabular-nums">
              {hasCustomDateRange ? 'Rentang Kustom' : formatMonthLabel(month)}
            </span>
            <button
              type="button"
              onClick={() => changeMonth(1)}
              disabled={hasCustomDateRange}
              className="flex h-9 w-9 items-center justify-center rounded-r-lg text-(--text-secondary) hover:bg-(--bg-subtle) disabled:cursor-not-allowed"
              aria-label="Bulan berikutnya"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-4 text-xs tabular-nums">
              <span className="text-(--text-secondary)">
                Masuk: <strong className="text-(--income)">{formatRupiah(totals.income)}</strong>
              </span>
              <span className="text-(--text-secondary)">
                Keluar: <strong className="text-(--expense)">{formatRupiah(totals.expense)}</strong>
              </span>
            </div>

            <div
              className="inline-flex rounded-lg bg-(--bg-subtle) p-1"
              role="group"
              aria-label="Mode tampilan"
            >
              <button
                type="button"
                onClick={() => handleViewChange('list')}
                aria-label="Tampilan Daftar"
                aria-pressed={viewMode === 'list'}
                className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                  viewMode === 'list'
                    ? 'bg-(--bg-surface) text-(--text-primary) shadow-xs'
                    : 'text-(--text-secondary) hover:text-(--text-primary)'
                }`}
              >
                <List className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={() => handleViewChange('calendar')}
                aria-label="Tampilan Kalender"
                aria-pressed={viewMode === 'calendar'}
                className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                  viewMode === 'calendar'
                    ? 'bg-(--bg-surface) text-(--text-primary) shadow-xs'
                    : 'text-(--text-secondary) hover:text-(--text-primary)'
                }`}
              >
                <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--text-muted)" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari catatan / kategori..."
              className="ledger-input min-h-10! pl-9"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="ledger-input min-h-10!"
            aria-label="Filter tipe"
          >
            <option value="">Semua tipe</option>
            <option value="expense">Pengeluaran</option>
            <option value="income">Pemasukan</option>
            <option value="transfer">Transfer</option>
          </select>
          <select
            value={walletFilter}
            onChange={(e) => setWalletFilter(e.target.value)}
            className="ledger-input min-h-10!"
            aria-label="Filter dompet"
          >
            <option value="">Semua dompet</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="ledger-input min-h-10!"
            aria-label="Filter kategori"
          >
            <option value="">Semua kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Advanced filter toggle + actions */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-(--text-secondary) transition-colors hover:bg-(--bg-subtle) hover:text-(--text-primary)"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} />
            Filter lanjutan
            {advancedFilterCount > 0 && (
              <span className="rounded-md bg-(--accent) px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-(--accent-fg)">
                {advancedFilterCount}
              </span>
            )}
          </button>

          {hasAnyFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-(--text-secondary) transition-colors hover:bg-(--bg-subtle) hover:text-(--text-primary)"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
              Reset filter
            </button>
          )}
        </div>

        {showAdvanced && (
          <div className="grid grid-cols-1 gap-2.5 border-t border-(--border-hairline) pt-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label htmlFor="tx-filter-start" className="mb-1 block text-[11px] font-medium text-(--text-muted)">
                Dari Tanggal
              </label>
              <input
                id="tx-filter-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="ledger-input min-h-10! tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="tx-filter-end" className="mb-1 block text-[11px] font-medium text-(--text-muted)">
                Sampai Tanggal
              </label>
              <input
                id="tx-filter-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="ledger-input min-h-10! tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="tx-filter-min" className="mb-1 block text-[11px] font-medium text-(--text-muted)">
                Nominal Minimal
              </label>
              <AmountInput
                id="tx-filter-min"
                value={minAmountStr}
                onChange={setMinAmountStr}
                placeholder="0"
              />
            </div>
            <div>
              <label htmlFor="tx-filter-max" className="mb-1 block text-[11px] font-medium text-(--text-muted)">
                Nominal Maksimal
              </label>
              <AmountInput
                id="tx-filter-max"
                value={maxAmountStr}
                onChange={setMaxAmountStr}
                placeholder="Tanpa batas"
              />
            </div>
            <div>
              <label htmlFor="tx-filter-source" className="mb-1 block text-[11px] font-medium text-(--text-muted)">
                Asal Transaksi
              </label>
              <select
                id="tx-filter-source"
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="ledger-input min-h-10!"
              >
                <option value="">Semua asal</option>
                <option value="regular">Transaksi biasa</option>
                <option value="debt">Cicilan hutang/piutang</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={loadTransactions} />}

      {loading ? (
        <div className="ledger-card space-y-3 p-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-(--bg-subtle)" />
          ))}
        </div>
      ) : viewMode === 'calendar' ? (
        <div className="space-y-4">
          <div className="ledger-card overflow-hidden">
            <div className="grid grid-cols-7 border-b border-(--border-hairline) bg-(--bg-subtle)/40">
              {DAY_LABELS.map((label) => (
                <div
                  key={label}
                  className="py-2 text-center text-[11px] font-semibold uppercase tracking-[0.04em] text-(--text-muted)"
                >
                  {label}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-(--border-hairline)">
              {calendarCells.map((cell) => {
                const summary = dailySummaryMap.get(cell.date);
                const isToday = cell.date === todayISO();
                const isSelected = cell.date === selectedDate;
                return (
                  <button
                    key={cell.date}
                    type="button"
                    onClick={() => {
                      if (!cell.inMonth) {
                        setMonth(cell.date.slice(0, 7));
                      }
                      setSelectedDate(cell.date);
                    }}
                    className={`flex min-h-15 flex-col items-start justify-between p-1.5 text-left transition-colors sm:min-h-20.5 sm:p-2 ${
                      isSelected
                        ? 'bg-(--bg-subtle) ring-2 ring-inset ring-(--accent)'
                        : cell.inMonth
                        ? 'bg-(--bg-surface) hover:bg-(--bg-subtle)/60'
                        : 'bg-(--bg-canvas) text-(--text-muted) opacity-55 hover:opacity-90'
                    }`}
                  >
                    <span
                      className={`inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1 text-xs font-semibold tabular-nums ${
                        isToday
                          ? 'bg-(--accent) text-(--accent-fg)'
                          : 'text-(--text-primary)'
                      }`}
                    >
                      {cell.day}
                    </span>

                    {summary && (
                      <div className="mt-1 w-full space-y-0.5">
                        {/* Desktop compact amounts */}
                        <div className="hidden space-y-0.5 sm:block">
                          {summary.income > 0 && (
                            <p className="truncate text-[10px] font-semibold tabular-nums text-(--income)">
                              +{formatRupiahShort(summary.income)}
                            </p>
                          )}
                          {summary.expense > 0 && (
                            <p className="truncate text-[10px] font-semibold tabular-nums text-(--expense)">
                              -{formatRupiahShort(summary.expense)}
                            </p>
                          )}
                        </div>
                        {/* Mobile dots */}
                        <div className="flex items-center gap-1 sm:hidden">
                          {summary.income > 0 && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                          {summary.expense > 0 && <span className="h-1.5 w-1.5 rounded-full bg-red-500" />}
                          {summary.income === 0 && summary.expense === 0 && summary.count > 0 && (
                            <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                          )}
                        </div>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected date detail */}
          <div className="ledger-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--border-hairline) bg-(--bg-subtle)/40 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-(--text-primary)">
                  {formatDateGroup(selectedDate)}
                </span>
                <span className="rounded-md bg-(--bg-surface) px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-(--text-muted)">
                  {selectedDayTransactions.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingTx(null);
                  setModalOpen(true);
                }}
                className="btn-secondary min-h-8! px-2.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                Catat di tanggal ini
              </button>
            </div>
            {selectedDayTransactions.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="Tidak ada transaksi di tanggal ini"
                description="Pilih tanggal lain pada kalender atau tambahkan transaksi baru."
              />
            ) : (
              <div className="divide-y divide-(--border-hairline)">
                {selectedDayTransactions.map(renderTransactionRow)}
              </div>
            )}
          </div>
        </div>
      ) : grouped.length === 0 ? (
        <div className="ledger-card">
          <EmptyState
            icon={ArrowLeftRight}
            title="Belum ada transaksi di periode ini"
            description="Coba ganti bulan atau filter, atau catat transaksi baru."
            action={
              <button
                type="button"
                onClick={() => {
                  setEditingTx(null);
                  setModalOpen(true);
                }}
                className="btn-primary min-h-9.5! text-xs"
              >
                <Plus className="h-4 w-4" strokeWidth={2} />
                Catat Transaksi
              </button>
            }
          />
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(([date, list]) => (
            <div key={date} className="ledger-card overflow-hidden">
              <div className="border-b border-(--border-hairline) bg-(--bg-subtle)/40 px-4 py-2 text-xs font-semibold text-(--text-secondary)">
                {formatDateGroup(date)}
              </div>
              <div className="divide-y divide-(--border-hairline)">
                {list.map(renderTransactionRow)}
              </div>
            </div>
          ))}
        </div>
      )}

      <TransactionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadTransactions}
        initialTx={editingTx}
        defaultDate={viewMode === 'calendar' ? selectedDate : undefined}
      />
    </div>
  );
}
