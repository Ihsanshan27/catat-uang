import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Calendar, CheckCircle2, HandCoins, History, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import {
  formatDateShort,
  formatRupiah,
  formatRupiahInput,
  isOverdue,
  parseRupiahInput,
  todayISO,
} from '../lib/format';
import { useToast } from '../context/ToastContext';
import type { Debt, DebtPayment, Wallet } from '../types';
import { AmountInput } from '../components/AmountInput';
import { Modal } from '../components/Modal';
import { EmptyState, ErrorBanner } from '../components/StateViews';

export function DebtsPage() {
  const { toast } = useToast();
  const [tab, setTab] = useState<'debt' | 'receivable'>('debt');
  const [debts, setDebts] = useState<Debt[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<Debt | null>(null);
  const [personName, setPersonName] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [payTarget, setPayTarget] = useState<Debt | null>(null);
  const [payAmountStr, setPayAmountStr] = useState('');
  const [payDate, setPayDate] = useState(todayISO());
  const [payWalletId, setPayWalletId] = useState('');
  const [recordTx, setRecordTx] = useState(true);
  const [payNote, setPayNote] = useState('');
  const [payments, setPayments] = useState<DebtPayment[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dRes, wRes] = await Promise.all([
        api<{ debts: Debt[] }>(`/api/debts?direction=${tab}`),
        api<{ wallets: Wallet[] }>('/api/wallets'),
      ]);
      setDebts(dRes.debts);
      setWallets(wRes.wallets);
      if (wRes.wallets.length > 0 && !payWalletId) {
        setPayWalletId(wRes.wallets[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data hutang.');
    } finally {
      setLoading(false);
    }
  }, [tab, payWalletId]);

  useEffect(() => {
    load();
  }, [load]);

  const totalRemaining = debts
    .filter((d) => d.status !== 'paid')
    .reduce((sum, d) => sum + (d.amount - d.paid_amount), 0);

  const openNewDebt = () => {
    setEditingDebt(null);
    setPersonName('');
    setAmountStr('');
    setDueDate('');
    setNote('');
    setCreateOpen(true);
  };

  const openEditDebt = (debt: Debt) => {
    setEditingDebt(debt);
    setPersonName(debt.person_name);
    setAmountStr(formatRupiahInput(String(debt.amount)));
    setDueDate(debt.due_date ?? '');
    setNote(debt.note ?? '');
    setCreateOpen(true);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const amount = parseRupiahInput(amountStr);
    if (!personName.trim() || amount <= 0) {
      toast('Isi nama dan nominal lebih dari Rp 0.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      if (editingDebt) {
        await api(`/api/debts/${editingDebt.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            person_name: personName.trim(),
            amount,
            due_date: dueDate || null,
            note: note.trim(),
          }),
        });
        toast(editingDebt.direction === 'debt' ? 'Hutang diperbarui' : 'Piutang diperbarui');
      } else {
        await api('/api/debts', {
          method: 'POST',
          body: JSON.stringify({
            direction: tab,
            person_name: personName.trim(),
            amount,
            due_date: dueDate || null,
            note: note.trim(),
          }),
        });
        toast(tab === 'debt' ? 'Hutang dicatat' : 'Piutang dicatat');
      }
      setCreateOpen(false);
      setEditingDebt(null);
      setPersonName('');
      setAmountStr('');
      setDueDate('');
      setNote('');
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menyimpan data.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openPaymentModal = async (debt: Debt) => {
    setPayTarget(debt);
    const remaining = debt.amount - debt.paid_amount;
    setPayAmountStr(remaining > 0 ? formatRupiahInput(String(remaining)) : '');
    setPayDate(todayISO());
    setPayNote('');
    setRecordTx(true);
    if (!payWalletId && wallets[0]) setPayWalletId(wallets[0].id);

    setLoadingPayments(true);
    try {
      const res = await api<{ debt: Debt; payments: DebtPayment[] }>(`/api/debts/${debt.id}`);
      setPayments(res.payments);
    } catch {
      setPayments([]);
    } finally {
      setLoadingPayments(false);
    }
  };

  const handleAddPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const amount = parseRupiahInput(payAmountStr);
    if (amount <= 0) {
      toast('Masukkan nominal pembayaran.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await api(`/api/debts/${payTarget.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          amount,
          paid_date: payDate,
          wallet_id: recordTx ? payWalletId || null : null,
          record_transaction: recordTx,
          note: payNote.trim(),
        }),
      });
      toast('Pembayaran berhasil dicatat');
      setPayTarget(null);
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal mencatat pembayaran.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePayment = async (paymentId: string) => {
    if (!payTarget) return;
    if (!window.confirm('Batalkan riwayat cicilan ini?')) return;
    try {
      await api(`/api/debts/${payTarget.id}/payments?paymentId=${paymentId}`, { method: 'DELETE' });
      toast('Cicilan dibatalkan');
      const res = await api<{ debt: Debt; payments: DebtPayment[] }>(`/api/debts/${payTarget.id}`);
      setPayTarget(res.debt);
      setPayments(res.payments);
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal membatalkan cicilan.', 'error');
    }
  };

  const handleDeleteDebt = async (debt: Debt) => {
    if (!window.confirm(`Hapus catatan ${debt.direction === 'debt' ? 'hutang' : 'piutang'} "${debt.person_name}"?`)) {
      return;
    }
    try {
      await api(`/api/debts/${debt.id}`, { method: 'DELETE' });
      toast('Catatan dihapus');
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menghapus catatan.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] md:text-[22px]">Hutang & Piutang</h1>
          <p className="text-xs text-(--text-secondary)">Pantau tagihan, cicilan, dan tanggal jatuh tempo</p>
        </div>
        <button type="button" onClick={openNewDebt} className="btn-primary !min-h-[38px] text-xs">
          <Plus className="h-4 w-4" strokeWidth={2} />
          {tab === 'debt' ? 'Catat Hutang' : 'Catat Piutang'}
        </button>
      </div>

      {/* Tabs & Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-(--bg-subtle) p-1">
          {(
            [
              { id: 'debt', label: 'Hutang Saya' },
              { id: 'receivable', label: 'Piutang (Orang)' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[36px] rounded-md px-3.5 text-xs font-semibold transition-colors ${
                tab === item.id
                  ? 'bg-(--bg-surface) text-(--text-primary) shadow-xs'
                  : 'text-(--text-secondary) hover:text-(--text-primary)'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="text-xs text-(--text-secondary)">
          Total belum lunas:{' '}
          <strong
            className={`text-sm tabular-nums ${
              tab === 'debt' ? 'text-(--expense)' : 'text-(--income)'
            }`}
          >
            {formatRupiah(totalRemaining)}
          </strong>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="ledger-card h-36 animate-pulse bg-(--bg-subtle)" />
          ))}
        </div>
      ) : debts.length === 0 ? (
        <div className="ledger-card">
          <EmptyState
            icon={HandCoins}
            title={tab === 'debt' ? 'Tidak ada catatan hutang' : 'Tidak ada catatan piutang'}
            description="Tambahkan catatan baru agar cicilan dan jatuh tempo mudah dipantau."
            action={
              <button
                type="button"
                onClick={openNewDebt}
                className="btn-primary !min-h-[38px] text-xs"
              >
                <Plus className="h-4 w-4" strokeWidth={2} />
                {tab === 'debt' ? 'Catat Hutang' : 'Catat Piutang'}
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {debts.map((item) => {
            const remaining = Math.max(0, item.amount - item.paid_amount);
            const pct = item.amount > 0 ? Math.min(100, Math.round((item.paid_amount / item.amount) * 100)) : 0;
            const overdue = isOverdue(item.due_date, item.status);

            let badgeLabel = 'Belum Lunas';
            let badgeClass = 'bg-slate-500/10 text-(--neutral)';
            if (item.status === 'paid') {
              badgeLabel = 'Lunas';
              badgeClass = 'bg-emerald-500/10 text-(--income)';
            } else if (overdue) {
              badgeLabel = 'Jatuh Tempo';
              badgeClass = 'bg-red-500/10 text-(--expense)';
            } else if (item.status === 'partial') {
              badgeLabel = 'Cicilan';
              badgeClass = 'bg-amber-500/10 text-(--warning)';
            }

            return (
              <div key={item.id} className="ledger-card flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold">{item.person_name}</h3>
                      {item.due_date && (
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-(--text-muted) tabular-nums">
                          <Calendar className="h-3 w-3" strokeWidth={1.75} />
                          Jatuh tempo {formatDateShort(item.due_date)}
                        </p>
                      )}
                    </div>
                    <span className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${badgeClass}`}>
                      {badgeLabel}
                    </span>
                  </div>

                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <span className="text-lg font-semibold tracking-[-0.02em] tabular-nums">
                      {formatRupiah(remaining)}
                    </span>
                    <span className="text-xs text-(--text-muted) tabular-nums">
                      dari {formatRupiah(item.amount)}
                    </span>
                  </div>

                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-(--bg-subtle)">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: item.status === 'paid' ? 'var(--income)' : 'var(--accent)',
                      }}
                    />
                  </div>

                  {item.note && (
                    <p className="mt-2.5 line-clamp-2 text-xs text-(--text-secondary)">{item.note}</p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-(--border-hairline) pt-3">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openPaymentModal(item)}
                      className={
                        item.status === 'paid'
                          ? 'btn-secondary !min-h-[34px] px-3 text-xs'
                          : 'btn-primary !min-h-[34px] px-3 text-xs'
                      }
                    >
                      {item.status === 'paid' ? (
                        <>
                          <History className="h-3.5 w-3.5" strokeWidth={1.75} />
                          Riwayat
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                          {item.direction === 'debt' ? 'Bayar Cicilan' : 'Terima Bayar'}
                        </>
                      )}
                    </button>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => openEditDebt(item)}
                      aria-label={`Edit ${item.person_name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-(--text-muted) hover:bg-(--bg-subtle) hover:text-(--text-primary)"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDebt(item)}
                      aria-label={`Hapus ${item.person_name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-(--text-muted) hover:bg-red-500/10 hover:text-(--expense)"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Debt Modal */}
      <Modal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setEditingDebt(null);
        }}
        title={
          editingDebt
            ? editingDebt.direction === 'debt'
              ? 'Edit Hutang'
              : 'Edit Piutang'
            : tab === 'debt'
            ? 'Catat Hutang Baru'
            : 'Catat Piutang Baru'
        }
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="debt-person" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
              {tab === 'debt' ? 'Berhutang ke siapa?' : 'Siapa yang berhutang?'}
            </label>
            <input
              id="debt-person"
              type="text"
              required
              autoFocus
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              placeholder="Mis. Budi / Koperasi"
              className="ledger-input"
              maxLength={80}
            />
          </div>
          <div>
            <label htmlFor="debt-amount" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
              Total Nominal
            </label>
            <AmountInput id="debt-amount" value={amountStr} onChange={setAmountStr} required />
          </div>
          <div>
            <label htmlFor="debt-due" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
              Tanggal Jatuh Tempo (opsional)
            </label>
            <input
              id="debt-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="ledger-input tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="debt-note" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
              Catatan (opsional)
            </label>
            <input
              id="debt-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Mis. Pinjaman modal / patungan makan"
              className="ledger-input"
              maxLength={300}
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Payment & History Modal */}
      <Modal
        open={!!payTarget}
        onClose={() => setPayTarget(null)}
        title={
          payTarget
            ? `${payTarget.direction === 'debt' ? 'Cicilan Hutang' : 'Terima Piutang'} — ${payTarget.person_name}`
            : 'Cicilan'
        }
      >
        {payTarget && (
          <div className="space-y-5">
            <div className="flex items-center justify-between rounded-lg bg-(--bg-subtle) px-3.5 py-2.5 text-xs">
              <span className="text-(--text-secondary)">Sisa belum lunas</span>
              <span className="text-sm font-semibold tabular-nums">
                {formatRupiah(Math.max(0, payTarget.amount - payTarget.paid_amount))}
              </span>
            </div>

            {payTarget.status !== 'paid' && (
              <form onSubmit={handleAddPayment} className="space-y-3.5">
                <div>
                  <label htmlFor="pay-amount" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                    Nominal Bayar
                  </label>
                  <AmountInput id="pay-amount" value={payAmountStr} onChange={setPayAmountStr} required autoFocus />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="pay-date" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                      Tanggal Bayar
                    </label>
                    <input
                      id="pay-date"
                      type="date"
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                      className="ledger-input tabular-nums"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="pay-note" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                      Catatan
                    </label>
                    <input
                      id="pay-note"
                      type="text"
                      value={payNote}
                      onChange={(e) => setPayNote(e.target.value)}
                      placeholder="Mis. Cicilan ke-1"
                      className="ledger-input"
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-(--border-hairline) p-3 text-xs">
                  <input
                    type="checkbox"
                    checked={recordTx}
                    onChange={(e) => setRecordTx(e.target.checked)}
                    className="mt-0.5 accent-(--accent)"
                  />
                  <span>
                    <strong className="block font-medium text-(--text-primary)">
                      {payTarget.direction === 'debt'
                        ? 'Catat juga sebagai pengeluaran dompet'
                        : 'Catat juga sebagai pemasukan dompet'}
                    </strong>
                    <span className="text-(--text-muted)">Saldo dompet yang dipilih otomatis diperbarui.</span>
                  </span>
                </label>

                {recordTx && (
                  <div>
                    <label htmlFor="pay-wallet" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                      Pilih Dompet
                    </label>
                    <select
                      id="pay-wallet"
                      value={payWalletId}
                      onChange={(e) => setPayWalletId(e.target.value)}
                      className="ledger-input"
                      required
                    >
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({formatRupiah(w.balance)})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <button type="submit" disabled={submitting} className="btn-primary w-full">
                  {submitting ? 'Menyimpan...' : 'Simpan Pembayaran'}
                </button>
              </form>
            )}

            <div className="border-t border-(--border-hairline) pt-4">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-[0.04em] text-(--text-muted)">
                Riwayat Pembayaran
              </h3>
              {loadingPayments ? (
                <div className="h-12 animate-pulse rounded-lg bg-(--bg-subtle)" />
              ) : payments.length === 0 ? (
                <p className="text-xs text-(--text-muted)">Belum ada riwayat cicilan.</p>
              ) : (
                <div className="divide-y divide-(--border-hairline) rounded-lg border border-(--border-hairline)">
                  {payments.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold tabular-nums">{formatRupiah(p.amount)}</p>
                        <p className="truncate text-(--text-muted)">
                          {formatDateShort(p.paid_date)}
                          {p.wallet_name ? ` · ${p.wallet_name}` : ''}
                          {p.note ? ` · ${p.note}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePayment(p.id)}
                        aria-label="Batalkan cicilan"
                        className="rounded p-1.5 text-(--text-muted) hover:bg-red-500/10 hover:text-(--expense)"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
