import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, ChevronDown, ChevronRight, Plus, Repeat, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { formatMonthLabel, formatRupiah, parseRupiahInput } from '../lib/format';
import { useToast } from '../context/ToastContext';
import type { Category, RecurringTransaction, Wallet } from '../types';
import { AmountInput } from './AmountInput';
import { Modal } from './Modal';
import { Select } from './Select';

export function RecurringSection({
  month,
  wallets,
  categories,
  onApplied,
}: {
  month: string;
  wallets: Wallet[];
  categories: Category[];
  onApplied: () => void;
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<RecurringTransaction[]>([]);
  const [unavailable, setUnavailable] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [description, setDescription] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [walletId, setWalletId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [dayOfMonth, setDayOfMonth] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setUnavailable(false);
    try {
      const res = await api<{ recurring: RecurringTransaction[] }>('/api/recurring');
      setItems(res.recurring);
    } catch {
      setUnavailable(true);
      setItems([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreateModal = () => {
    setType('expense');
    setDescription('');
    setAmountStr('');
    setWalletId(wallets[0]?.id ?? '');
    const firstCat = categories.find((c) => c.type === 'expense');
    setCategoryId(firstCat?.id ?? '');
    setDayOfMonth(1);
    setModalOpen(true);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const amount = parseRupiahInput(amountStr);
    if (!description.trim() || amount <= 0 || !walletId) {
      toast('Lengkapi nama, nominal, dan dompet.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await api('/api/recurring', {
        method: 'POST',
        body: JSON.stringify({
          type,
          description: description.trim(),
          amount,
          wallet_id: walletId,
          category_id: categoryId || null,
          day_of_month: Math.max(1, Math.min(31, dayOfMonth)),
        }),
      });
      toast('Template transaksi berulang ditambahkan');
      setModalOpen(false);
      setOpen(true);
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menyimpan template.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApply = async (item: RecurringTransaction) => {
    setBusyId(item.id);
    try {
      await api(`/api/recurring/${item.id}/apply`, {
        method: 'POST',
        body: JSON.stringify({ month }),
      });
      toast(`"${item.description}" dicatat ke ${formatMonthLabel(month)}`);
      load();
      onApplied();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal mencatat transaksi berulang.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: RecurringTransaction) => {
    if (!window.confirm(`Hapus template "${item.description}"?`)) return;
    try {
      await api(`/api/recurring/${item.id}`, { method: 'DELETE' });
      toast('Template dihapus');
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menghapus template.', 'error');
    }
  };

  if (unavailable) return null;

  const filteredCats = categories.filter((c) => c.type === type);

  return (
    <div className="ledger-card overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          {open ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-(--text-muted)" strokeWidth={1.75} />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0 text-(--text-muted)" strokeWidth={1.75} />
          )}
          <Repeat className="h-4 w-4 shrink-0 text-(--text-secondary)" strokeWidth={1.75} />
          <span className="truncate text-xs font-semibold text-(--text-primary)">
            Transaksi Berulang (Rutin)
          </span>
          <span className="rounded-md bg-(--bg-subtle) px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-(--text-muted)">
            {items.length}
          </span>
        </button>
        <button
          type="button"
          onClick={openCreateModal}
          disabled={wallets.length === 0}
          className="btn-secondary min-h-8! px-2.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
          Template
        </button>
      </div>

      {open && (
        <div className="border-t border-(--border-hairline)">
          {items.length === 0 ? (
            <p className="px-4 py-5 text-center text-xs text-(--text-muted)">
              Belum ada template rutin (seperti Gaji, Kos, Internet). Tambahkan agar cukup 1 klik tiap bulan.
            </p>
          ) : (
            <div className="divide-y divide-(--border-hairline)">
              {items.map((item) => {
                const appliedThisMonth = item.last_applied_month === month;
                return (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-(--text-primary)">{item.description}</p>
                      <p className="truncate text-[11px] text-(--text-muted) tabular-nums">
                        Tgl {item.day_of_month} · {item.wallet_name}
                        {item.category_name ? ` · ${item.category_name}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-semibold tabular-nums ${
                          item.type === 'income' ? 'text-(--income)' : 'text-(--text-primary)'
                        }`}
                      >
                        {formatRupiah(item.amount, { signed: true, positive: item.type === 'income' })}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleApply(item)}
                        disabled={busyId === item.id}
                        className={
                          appliedThisMonth
                            ? 'btn-secondary min-h-8! px-2.5 text-[11px]'
                            : 'btn-primary min-h-8! px-2.5 text-[11px]'
                        }
                      >
                        {appliedThisMonth ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-(--income)" strokeWidth={2.25} />
                            Sudah Dicatat
                          </>
                        ) : busyId === item.id ? (
                          'Mencatat...'
                        ) : (
                          'Catat Bulan Ini'
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        aria-label={`Hapus ${item.description}`}
                        className="rounded p-1.5 text-(--text-muted) hover:bg-red-500/10 hover:text-(--expense)"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Template Transaksi Berulang">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-(--bg-subtle) p-1">
            {(
              [
                { id: 'expense', label: 'Pengeluaran' },
                { id: 'income', label: 'Pemasukan' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setType(t.id);
                  setCategoryId(categories.find((c) => c.type === t.id)?.id ?? '');
                }}
                className={`min-h-9 rounded-md text-xs font-semibold transition-colors ${
                  type === t.id
                    ? 'bg-(--bg-surface) text-(--text-primary) shadow-xs'
                    : 'text-(--text-secondary) hover:text-(--text-primary)'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div>
            <label htmlFor="rec-desc" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
              Nama / Catatan
            </label>
            <input
              id="rec-desc"
              type="text"
              required
              autoFocus
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mis. Gaji Bulanan / Kos / WiFi"
              className="ledger-input"
              maxLength={200}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="rec-amount" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                Nominal
              </label>
              <AmountInput id="rec-amount" value={amountStr} onChange={setAmountStr} required />
            </div>
            <div>
              <label htmlFor="rec-day" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                Tanggal Tiap Bulan
              </label>
              <input
                id="rec-day"
                type="number"
                min={1}
                max={31}
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(Math.max(1, Math.min(31, Number(e.target.value) || 1)))}
                className="ledger-input tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="rec-wallet" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                Dompet
              </label>
              <Select
                id="rec-wallet"
                value={walletId}
                onChange={setWalletId}
                options={wallets.map((w) => ({ value: w.id, label: w.name }))}
              />
            </div>
            <div>
              <label htmlFor="rec-cat" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                Kategori
              </label>
              <Select
                id="rec-cat"
                value={categoryId}
                onChange={setCategoryId}
                options={[
                  { value: '', label: 'Tanpa kategori' },
                  ...filteredCats.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Menyimpan...' : 'Simpan Template'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
