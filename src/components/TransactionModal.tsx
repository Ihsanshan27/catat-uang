import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { formatRupiahInput, parseRupiahInput, todayISO } from '../lib/format';
import { useToast } from '../context/ToastContext';
import type { Category, Transaction, Wallet } from '../types';
import { AmountInput } from './AmountInput';
import { Modal } from './Modal';

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  initialTx?: Transaction | null;
  defaultType?: 'expense' | 'income' | 'transfer';
  defaultDate?: string;
}

export function TransactionModal({
  open,
  onClose,
  onSaved,
  initialTx,
  defaultType = 'expense',
  defaultDate,
}: TransactionModalProps) {
  const { toast } = useToast();
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [type, setType] = useState<'expense' | 'income' | 'transfer'>(defaultType);
  const [amountStr, setAmountStr] = useState('');
  const [walletId, setWalletId] = useState('');
  const [toWalletId, setToWalletId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [txDate, setTxDate] = useState(todayISO());
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    Promise.all([
      api<{ wallets: Wallet[] }>('/api/wallets'),
      api<{ categories: Category[] }>('/api/categories'),
    ])
      .then(([wRes, cRes]) => {
        setWallets(wRes.wallets);
        setCategories(cRes.categories);
        if (initialTx) {
          setType(initialTx.type);
          setAmountStr(formatRupiahInput(String(initialTx.amount)));
          setWalletId(initialTx.wallet_id);
          setToWalletId(initialTx.to_wallet_id ?? '');
          setCategoryId(initialTx.category_id ?? '');
          setTxDate(initialTx.tx_date);
          setDescription(initialTx.description);
        } else {
          setType(defaultType);
          setAmountStr('');
          setWalletId(wRes.wallets[0]?.id ?? '');
          setToWalletId(wRes.wallets[1]?.id ?? '');
          const firstCat = cRes.categories.find((c) => c.type === (defaultType === 'income' ? 'income' : 'expense'));
          setCategoryId(firstCat?.id ?? '');
          setTxDate(defaultDate || todayISO());
          setDescription('');
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Gagal memuat data dompet.'));
  }, [open, initialTx, defaultType, defaultDate]);

  const filteredCategories = categories.filter((c) => c.type === (type === 'income' ? 'income' : 'expense'));

  const handleTypeChange = (next: 'expense' | 'income' | 'transfer') => {
    setType(next);
    if (next !== 'transfer') {
      const firstCat = categories.find((c) => c.type === next);
      setCategoryId(firstCat?.id ?? '');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const amount = parseRupiahInput(amountStr);
    if (amount <= 0) {
      setError('Masukkan nominal lebih dari Rp 0.');
      return;
    }
    if (!walletId) {
      setError('Pilih dompet terlebih dahulu.');
      return;
    }
    if (type === 'transfer' && (!toWalletId || toWalletId === walletId)) {
      setError('Pilih dompet tujuan yang berbeda.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        type,
        amount,
        wallet_id: walletId,
        to_wallet_id: type === 'transfer' ? toWalletId : null,
        category_id: type === 'transfer' ? null : categoryId || null,
        tx_date: txDate,
        description: description.trim(),
      };

      if (initialTx) {
        await api(`/api/transactions/${initialTx.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast('Transaksi diperbarui');
      } else {
        await api('/api/transactions', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast('Transaksi dicatat');
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={initialTx ? 'Edit Transaksi' : 'Catat Transaksi'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Segmented control tipe */}
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-(--bg-subtle) p-1">
          {(
            [
              { id: 'expense', label: 'Keluar' },
              { id: 'income', label: 'Masuk' },
              { id: 'transfer', label: 'Transfer' },
            ] as const
          ).map((tab) => {
            const active = type === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTypeChange(tab.id)}
                className={`min-h-[36px] rounded-md text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-(--bg-surface) text-(--text-primary) shadow-xs'
                    : 'text-(--text-secondary) hover:text-(--text-primary)'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div>
          <label htmlFor="tx-amount" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
            Nominal
          </label>
          <AmountInput id="tx-amount" value={amountStr} onChange={setAmountStr} autoFocus required />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="tx-wallet" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
              {type === 'transfer' ? 'Dari Dompet' : 'Dompet'}
            </label>
            <select
              id="tx-wallet"
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              className="ledger-input"
              required
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          {type === 'transfer' ? (
            <div>
              <label htmlFor="tx-to-wallet" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                Ke Dompet
              </label>
              <select
                id="tx-to-wallet"
                value={toWalletId}
                onChange={(e) => setToWalletId(e.target.value)}
                className="ledger-input"
                required
              >
                <option value="">Pilih dompet...</option>
                {wallets
                  .filter((w) => w.id !== walletId)
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
              </select>
            </div>
          ) : (
            <div>
              <label htmlFor="tx-category" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                Kategori
              </label>
              <select
                id="tx-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="ledger-input"
              >
                <option value="">Tanpa kategori</option>
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="tx-date" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
              Tanggal
            </label>
            <input
              id="tx-date"
              type="date"
              value={txDate}
              onChange={(e) => setTxDate(e.target.value)}
              className="ledger-input tabular-nums"
              required
            />
          </div>
          <div>
            <label htmlFor="tx-desc" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
              Catatan
            </label>
            <input
              id="tx-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={type === 'transfer' ? 'Mis. Tarik tunai' : 'Mis. Makan siang'}
              className="ledger-input"
              maxLength={200}
            />
          </div>
        </div>

        {error && <p className="text-xs font-medium text-(--expense)">{error}</p>}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="btn-secondary">
            Batal
          </button>
          <button type="submit" disabled={submitting} className="btn-primary flex-1 sm:flex-none">
            {submitting ? 'Menyimpan...' : initialTx ? 'Simpan Perubahan' : 'Simpan'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
