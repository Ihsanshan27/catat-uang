import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { formatRupiah, formatRupiahInput, parseRupiahInput } from '../lib/format';
import { CATEGORY_ICON_OPTIONS, getCategoryIcon, getWalletIcon } from '../lib/icons';
import { useToast } from '../context/ToastContext';
import type { Category, Wallet } from '../types';
import { AmountInput } from '../components/AmountInput';
import { BudgetsSection } from '../components/BudgetsSection';
import { Modal } from '../components/Modal';
import { ErrorBanner } from '../components/StateViews';

const COLOR_PRESETS = ['#14532D', '#0F766E', '#334155', '#B91C1C', '#B45309', '#5E5E58'];

export function WalletsPage() {
  const { toast } = useToast();
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Wallet modal state
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [wName, setWName] = useState('');
  const [wType, setWType] = useState<Wallet['type']>('cash');
  const [wInitial, setWInitial] = useState('');
  const [wColor, setWColor] = useState(COLOR_PRESETS[0]);

  // Category modal state
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [cName, setCName] = useState('');
  const [cType, setCType] = useState<'expense' | 'income'>('expense');
  const [cIcon, setCIcon] = useState('Tag');
  const [cColor, setCColor] = useState(COLOR_PRESETS[3]);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [wRes, cRes] = await Promise.all([
        api<{ wallets: Wallet[] }>('/api/wallets'),
        api<{ categories: Category[] }>('/api/categories'),
      ]);
      setWallets(wRes.wallets);
      setCategories(cRes.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat dompet & kategori.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openNewWallet = () => {
    setEditingWallet(null);
    setWName('');
    setWType('bank');
    setWInitial('');
    setWColor(COLOR_PRESETS[0]);
    setWalletModalOpen(true);
  };

  const openEditWallet = (w: Wallet) => {
    setEditingWallet(w);
    setWName(w.name);
    setWType(w.type);
    setWInitial(w.initial_balance > 0 ? formatRupiahInput(String(w.initial_balance)) : '');
    setWColor(w.color);
    setWalletModalOpen(true);
  };

  const handleSaveWallet = async (e: FormEvent) => {
    e.preventDefault();
    if (!wName.trim()) return;
    setSubmitting(true);
    try {
      const payload = {
        name: wName.trim(),
        type: wType,
        initial_balance: parseRupiahInput(wInitial),
        color: wColor,
      };
      if (editingWallet) {
        await api(`/api/wallets/${editingWallet.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        toast('Dompet diperbarui');
      } else {
        await api('/api/wallets', { method: 'POST', body: JSON.stringify(payload) });
        toast('Dompet ditambahkan');
      }
      setWalletModalOpen(false);
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menyimpan dompet.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteWallet = async (w: Wallet) => {
    if (wallets.length <= 1) {
      toast('Minimal harus ada 1 dompet aktif.', 'error');
      return;
    }
    if (!window.confirm(`Arsipkan dompet "${w.name}"?`)) return;
    try {
      await api(`/api/wallets/${w.id}`, { method: 'DELETE' });
      toast('Dompet diarsipkan');
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menghapus dompet.', 'error');
    }
  };

  const openNewCategory = () => {
    setEditingCat(null);
    setCName('');
    setCType('expense');
    setCIcon('Tag');
    setCColor(COLOR_PRESETS[3]);
    setCatModalOpen(true);
  };

  const openEditCategory = (cat: Category) => {
    setEditingCat(cat);
    setCName(cat.name);
    setCType(cat.type);
    setCIcon(cat.icon);
    setCColor(cat.color);
    setCatModalOpen(true);
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    setSubmitting(true);
    try {
      const payload = { name: cName.trim(), type: cType, icon: cIcon, color: cColor };
      if (editingCat) {
        await api(`/api/categories/${editingCat.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast('Kategori diperbarui');
      } else {
        await api('/api/categories', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast('Kategori ditambahkan');
      }
      setCatModalOpen(false);
      setEditingCat(null);
      setCName('');
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menyimpan kategori.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    if (!window.confirm(`Hapus kategori "${cat.name}"?`)) return;
    try {
      await api(`/api/categories/${cat.id}`, { method: 'DELETE' });
      toast('Kategori dihapus');
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menghapus kategori.', 'error');
    }
  };

  const totalBalance = wallets.reduce((sum, w) => sum + w.balance, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] md:text-[22px]">Dompet & Kategori</h1>
          <p className="text-xs text-(--text-secondary)">Atur sumber dana dan pengelompokan transaksi</p>
        </div>
        <button type="button" onClick={openNewWallet} className="btn-primary !min-h-[38px] text-xs">
          <Plus className="h-4 w-4" strokeWidth={2} />
          Tambah Dompet
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {/* Wallets */}
      <section className="space-y-3">
        <div className="flex items-center justify-between text-xs text-(--text-secondary)">
          <span className="font-semibold uppercase tracking-[0.04em] text-(--text-muted)">Dompet Aktif</span>
          <span className="tabular-nums">
            Total: <strong className="text-(--text-primary)">{formatRupiah(totalBalance)}</strong>
          </span>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="ledger-card h-24 animate-pulse bg-(--bg-subtle)" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {wallets.map((w) => {
              const Icon = getWalletIcon(w.type);
              return (
                <div key={w.id} className="ledger-card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-white"
                        style={{ backgroundColor: w.color }}
                      >
                        <Icon className="h-4 w-4" strokeWidth={1.75} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">{w.name}</p>
                        <p className="text-[11px] capitalize text-(--text-muted)">{w.type}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => openEditWallet(w)}
                        aria-label={`Edit ${w.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-(--text-muted) hover:bg-(--bg-subtle) hover:text-(--text-primary)"
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteWallet(w)}
                        aria-label={`Arsipkan ${w.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-(--text-muted) hover:bg-red-500/10 hover:text-(--expense)"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                  <p className="mt-4 text-lg font-semibold tracking-[-0.02em] tabular-nums">
                    {formatRupiah(w.balance)}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Monthly Budgets */}
      <BudgetsSection categories={categories} />

      {/* Categories */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-[0.04em] text-(--text-muted)">Kategori</span>
          <button type="button" onClick={openNewCategory} className="btn-secondary !min-h-[34px] text-xs">
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            Tambah Kategori
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {(['expense', 'income'] as const).map((type) => {
            const list = categories.filter((c) => c.type === type);
            return (
              <div key={type} className="ledger-card overflow-hidden">
                <div className="border-b border-(--border-hairline) px-4 py-2.5 text-xs font-semibold text-(--text-secondary)">
                  {type === 'expense' ? 'Pengeluaran' : 'Pemasukan'} ({list.length})
                </div>
                <div className="divide-y divide-(--border-hairline)">
                  {list.map((cat) => {
                    const Icon = getCategoryIcon(cat.icon);
                    return (
                      <div key={cat.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-(--bg-subtle) text-(--text-secondary)">
                            <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </div>
                          <span className="text-sm font-medium">{cat.name}</span>
                        </div>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => openEditCategory(cat)}
                            aria-label={`Edit ${cat.name}`}
                            className="rounded p-1.5 text-(--text-muted) hover:bg-(--bg-subtle) hover:text-(--text-primary)"
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat)}
                            aria-label={`Hapus ${cat.name}`}
                            className="rounded p-1.5 text-(--text-muted) hover:bg-red-500/10 hover:text-(--expense)"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Wallet Modal */}
      <Modal
        open={walletModalOpen}
        onClose={() => setWalletModalOpen(false)}
        title={editingWallet ? 'Edit Dompet' : 'Tambah Dompet'}
      >
        <form onSubmit={handleSaveWallet} className="space-y-4">
          <div>
            <label htmlFor="w-name" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
              Nama Dompet
            </label>
            <input
              id="w-name"
              type="text"
              required
              autoFocus
              value={wName}
              onChange={(e) => setWName(e.target.value)}
              placeholder="Mis. BCA, GoPay, Cash"
              className="ledger-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="w-type" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                Tipe
              </label>
              <select
                id="w-type"
                value={wType}
                onChange={(e) => setWType(e.target.value as Wallet['type'])}
                className="ledger-input"
              >
                <option value="cash">Cash</option>
                <option value="bank">Bank</option>
                <option value="ewallet">E-Wallet</option>
                <option value="other">Lainnya</option>
              </select>
            </div>
            <div>
              <label htmlFor="w-initial" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                Saldo Awal
              </label>
              <AmountInput id="w-initial" value={wInitial} onChange={setWInitial} />
            </div>
          </div>
          <div>
            <span className="mb-1.5 block text-xs font-medium text-(--text-secondary)">Warna</span>
            <div className="flex gap-2">
              {COLOR_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setWColor(c)}
                  aria-label={`Pilih warna ${c}`}
                  className={`h-7 w-7 rounded-full border-2 transition-transform ${
                    wColor === c ? 'scale-110 border-(--text-primary)' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setWalletModalOpen(false)} className="btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Category Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => {
          setCatModalOpen(false);
          setEditingCat(null);
        }}
        title={editingCat ? 'Edit Kategori' : 'Tambah Kategori'}
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-(--bg-subtle) p-1">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setCType(t)}
                className={`min-h-[36px] rounded-md text-xs font-semibold ${
                  cType === t ? 'bg-(--bg-surface) text-(--text-primary)' : 'text-(--text-secondary)'
                }`}
              >
                {t === 'expense' ? 'Pengeluaran' : 'Pemasukan'}
              </button>
            ))}
          </div>
          <div>
            <label htmlFor="c-name" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
              Nama Kategori
            </label>
            <input
              id="c-name"
              type="text"
              required
              autoFocus
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              placeholder="Mis. Kopi, Donasi"
              className="ledger-input"
            />
          </div>
          <div>
            <span className="mb-1.5 block text-xs font-medium text-(--text-secondary)">Ikon</span>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_ICON_OPTIONS.map((name) => {
                const Icon = getCategoryIcon(name);
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setCIcon(name)}
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                      cIcon === name
                        ? 'border-(--accent) bg-(--bg-subtle) text-(--accent)'
                        : 'border-(--border-hairline) text-(--text-secondary)'
                    }`}
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <span className="mb-1.5 block text-xs font-medium text-(--text-secondary)">Warna</span>
            <div className="flex gap-2">
              {COLOR_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCColor(c)}
                  className={`h-7 w-7 rounded-full border-2 ${
                    cColor === c ? 'scale-110 border-(--text-primary)' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setCatModalOpen(false)} className="btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
