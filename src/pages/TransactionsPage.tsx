import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  currentMonthISO,
  formatDateGroup,
  formatMonthLabel,
  formatRupiah,
  shiftMonth,
} from '../lib/format';
import { getCategoryIcon } from '../lib/icons';
import { useToast } from '../context/ToastContext';
import type { Category, Transaction, Wallet } from '../types';
import { EmptyState, ErrorBanner } from '../components/StateViews';
import { TransactionModal } from '../components/TransactionModal';

export function TransactionsPage() {
  const { toast } = useToast();
  const [month, setMonth] = useState(currentMonthISO());
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [walletFilter, setWalletFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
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

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ month });
      if (typeFilter) params.set('type', typeFilter);
      if (walletFilter) params.set('walletId', walletFilter);
      if (categoryFilter) params.set('categoryId', categoryFilter);
      if (query.trim()) params.set('q', query.trim());

      const res = await api<{ transactions: Transaction[] }>(`/api/transactions?${params.toString()}`);
      setTransactions(res.transactions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat transaksi.');
    } finally {
      setLoading(false);
    }
  }, [month, typeFilter, walletFilter, categoryFilter, query]);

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
          <p className="text-xs text-[var(--text-secondary)]">Riwayat pemasukan, pengeluaran, dan transfer</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={transactions.length === 0}
            className="btn-secondary !min-h-[38px] text-xs"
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
            className="btn-primary !min-h-[38px] text-xs"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            Tambah
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="ledger-card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
              className="flex h-9 w-9 items-center justify-center rounded-l-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <span className="min-w-[120px] px-2 text-center text-xs font-semibold tabular-nums">
              {formatMonthLabel(month)}
            </span>
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              className="flex h-9 w-9 items-center justify-center rounded-r-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              aria-label="Bulan berikutnya"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="flex items-center gap-4 text-xs tabular-nums">
            <span className="text-[var(--text-secondary)]">
              Masuk: <strong className="text-[var(--income)]">{formatRupiah(totals.income)}</strong>
            </span>
            <span className="text-[var(--text-secondary)]">
              Keluar: <strong className="text-[var(--expense)]">{formatRupiah(totals.expense)}</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari catatan / kategori..."
              className="ledger-input !min-h-[40px] pl-9"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="ledger-input !min-h-[40px]"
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
            className="ledger-input !min-h-[40px]"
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
            className="ledger-input !min-h-[40px]"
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
      </div>

      {error && <ErrorBanner message={error} onRetry={loadTransactions} />}

      {loading ? (
        <div className="ledger-card space-y-3 p-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
          ))}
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
                className="btn-primary !min-h-[38px] text-xs"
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
              <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]">
                {formatDateGroup(date)}
              </div>
              <div className="divide-y divide-[var(--border-hairline)]">
                {list.map((tx) => {
                  const Icon = tx.type === 'transfer' ? ArrowLeftRight : getCategoryIcon(tx.category_icon);
                  const amountClass =
                    tx.type === 'income'
                      ? 'text-[var(--income)]'
                      : tx.type === 'expense'
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--neutral)]';

                  return (
                    <div key={tx.id} className="flex items-center gap-3 px-4 py-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                        <Icon className="h-4 w-4" strokeWidth={1.75} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {tx.description ||
                            (tx.type === 'transfer'
                              ? `Transfer ke ${tx.to_wallet_name}`
                              : tx.category_name || 'Transaksi')}
                        </p>
                        <p className="truncate text-xs text-[var(--text-muted)]">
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
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(tx)}
                            aria-label="Hapus transaksi"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-red-500/10 hover:text-[var(--expense)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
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
      />
    </div>
  );
}
