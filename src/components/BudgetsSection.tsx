import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Plus, Target, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import {
  currentMonthISO,
  formatMonthLabel,
  formatRupiah,
  formatRupiahInput,
  parseRupiahInput,
  shiftMonth,
} from '../lib/format';
import { useToast } from '../context/ToastContext';
import type { BudgetItem, Category } from '../types';
import { AmountInput } from './AmountInput';
import { Modal } from './Modal';
import { Select } from './Select';
import { EmptyState } from './StateViews';

export function BudgetsSection({ categories }: { categories: Category[] }) {
  const { toast } = useToast();
  const [month, setMonth] = useState(currentMonthISO());
  const [budgets, setBudgets] = useState<BudgetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [catId, setCatId] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const expenseCategories = categories.filter((c) => c.type === 'expense');

  const load = useCallback(async () => {
    setLoading(true);
    setUnavailable(false);
    try {
      const res = await api<{ budgets: BudgetItem[] }>(`/api/budgets?month=${month}`);
      setBudgets(res.budgets);
    } catch {
      setUnavailable(true);
      setBudgets([]);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const openModal = (existing?: BudgetItem) => {
    if (existing) {
      setCatId(existing.category_id);
      setAmountStr(formatRupiahInput(String(existing.amount)));
    } else {
      setCatId(expenseCategories[0]?.id ?? '');
      setAmountStr('');
    }
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const amount = parseRupiahInput(amountStr);
    if (!catId || amount <= 0) {
      toast('Pilih kategori dan isi target nominal > Rp 0.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await api('/api/budgets', {
        method: 'POST',
        body: JSON.stringify({ category_id: catId, month, amount }),
      });
      toast('Target anggaran disimpan');
      setModalOpen(false);
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menyimpan anggaran.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: BudgetItem) => {
    if (!window.confirm(`Hapus anggaran "${item.category_name}" untuk ${formatMonthLabel(month)}?`)) return;
    try {
      await api(`/api/budgets/${item.id}`, { method: 'DELETE' });
      toast('Anggaran dihapus');
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menghapus anggaran.', 'error');
    }
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-[0.04em] text-(--text-muted)">
            Anggaran Bulanan
          </span>
          <div className="inline-flex items-center rounded-lg border border-(--border-hairline) bg-(--bg-surface)">
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
              aria-label="Bulan sebelumnya"
              className="flex h-7 w-7 items-center justify-center rounded-l-lg text-(--text-secondary) hover:bg-(--bg-subtle)"
            >
              <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
            <span className="min-w-28 px-1.5 text-center text-[11px] font-semibold tabular-nums">
              {formatMonthLabel(month)}
            </span>
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              aria-label="Bulan berikutnya"
              className="flex h-7 w-7 items-center justify-center rounded-r-lg text-(--text-secondary) hover:bg-(--bg-subtle)"
            >
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openModal()}
          disabled={expenseCategories.length === 0 || unavailable}
          className="btn-secondary min-h-8.5! text-xs"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
          Atur Anggaran
        </button>
      </div>

      {unavailable ? (
        <div className="ledger-card px-4 py-3 text-xs text-(--text-secondary)">
          Tabel anggaran belum tersedia di database D1. Jalankan migrasi <code>0003_budgets.sql</code> terlebih dahulu.
        </div>
      ) : loading ? (
        <div className="ledger-card h-24 animate-pulse bg-(--bg-subtle)" />
      ) : budgets.length === 0 ? (
        <div className="ledger-card">
          <EmptyState
            icon={Target}
            useLottie={false}
            title="Belum ada anggaran di bulan ini"
            description="Tetapkan batas pengeluaran per kategori agar pengeluaran tetap terkontrol."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
                : 'text-(--income)';

            return (
              <div key={b.id} className="ledger-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openModal(b)}
                    className="min-w-0 text-left hover:underline"
                  >
                    <p className="truncate text-sm font-semibold text-(--text-primary)">{b.category_name}</p>
                    <p className="mt-0.5 text-[11px] text-(--text-muted) tabular-nums">
                      Target {formatRupiah(b.amount)}
                    </p>
                  </button>
                  <div className="flex items-center gap-1">
                    <span className={`text-xs font-semibold tabular-nums ${textTone}`}>{rawPct}%</span>
                    <button
                      type="button"
                      onClick={() => handleDelete(b)}
                      aria-label={`Hapus anggaran ${b.category_name}`}
                      className="rounded p-1 text-(--text-muted) hover:bg-red-500/10 hover:text-(--expense)"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-(--bg-subtle)">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${barPct}%`, backgroundColor: barColor }}
                  />
                </div>
                <p className="mt-2 text-xs text-(--text-secondary) tabular-nums">
                  Terpakai: <strong className="text-(--text-primary)">{formatRupiah(b.spent)}</strong>
                </p>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={`Anggaran — ${formatMonthLabel(month)}`}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="budget-cat" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
              Kategori Pengeluaran
            </label>
            <Select
              id="budget-cat"
              value={catId}
              onChange={setCatId}
              options={expenseCategories.map((c) => ({ value: c.id, label: c.name }))}
            />
          </div>
          <div>
            <label htmlFor="budget-amount" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
              Batas Pengeluaran per Bulan
            </label>
            <AmountInput id="budget-amount" value={amountStr} onChange={setAmountStr} required autoFocus />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
