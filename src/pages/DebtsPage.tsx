import { useCallback, useEffect, useMemo, useState, type DragEvent, type FormEvent } from 'react';
import {
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Copy,
  GripVertical,
  HandCoins,
  History,
  LayoutGrid,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  DAY_LABELS,
  buildCalendarDays,
  currentMonthISO,
  formatDateGroup,
  formatDateShort,
  formatMonthLabel,
  formatRupiah,
  formatRupiahInput,
  formatRupiahShort,
  isOverdue,
  parseRupiahInput,
  shiftMonth,
  todayISO,
} from '../lib/format';
import { useToast } from '../context/ToastContext';
import type { Debt, DebtPayment, Wallet } from '../types';
import { AmountInput } from '../components/AmountInput';
import { Modal } from '../components/Modal';
import { EmptyState, ErrorBanner } from '../components/StateViews';

const KANBAN_COLUMNS: Array<{ id: Debt['status']; label: string; dotClass: string }> = [
  { id: 'unpaid', label: 'Belum Lunas', dotClass: 'bg-slate-400' },
  { id: 'partial', label: 'Cicilan', dotClass: 'bg-amber-500' },
  { id: 'paid', label: 'Lunas', dotClass: 'bg-emerald-500' },
];

export function DebtsPage() {
  const { toast } = useToast();
  const [tab, setTab] = useState<'debt' | 'receivable'>('debt');
  const [viewMode, setViewMode] = useState<'grid' | 'kanban' | 'calendar'>(() => {
    try {
      const saved = localStorage.getItem('catatuang-debts-view');
      return saved === 'kanban' || saved === 'calendar' ? saved : 'grid';
    } catch {
      return 'grid';
    }
  });
  const [calMonth, setCalMonth] = useState(currentMonthISO());
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<Debt['status'] | null>(null);
  const [dragOverCardId, setDragOverCardId] = useState<string | null>(null);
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

  const handleViewChange = (mode: 'grid' | 'kanban' | 'calendar') => {
    setViewMode(mode);
    try {
      localStorage.setItem('catatuang-debts-view', mode);
    } catch {
      // ignore storage errors
    }
    if (mode === 'calendar' && !selectedDate.startsWith(calMonth)) {
      const today = todayISO();
      setSelectedDate(today.startsWith(calMonth) ? today : `${calMonth}-01`);
    }
  };

  const changeCalMonth = (delta: number) => {
    const next = shiftMonth(calMonth, delta);
    setCalMonth(next);
    const today = todayISO();
    setSelectedDate(today.startsWith(next) ? today : `${next}-01`);
  };

  const calendarCells = useMemo(() => buildCalendarDays(calMonth), [calMonth]);

  const dueByDate = useMemo(() => {
    const map = new Map<string, Debt[]>();
    for (const d of debts) {
      if (!d.due_date) continue;
      const arr = map.get(d.due_date) ?? [];
      arr.push(d);
      map.set(d.due_date, arr);
    }
    return map;
  }, [debts]);

  const selectedDateDebts = useMemo(
    () => debts.filter((d) => d.due_date === selectedDate),
    [debts, selectedDate]
  );

  const undatedDebts = useMemo(() => debts.filter((d) => !d.due_date), [debts]);

  const openNewDebtOnDate = (date: string) => {
    setEditingDebt(null);
    setPersonName('');
    setAmountStr('');
    setDueDate(date);
    setNote('');
    setCreateOpen(true);
  };

  const handleDuplicateDebt = async (debt: Debt) => {
    try {
      await api('/api/debts', {
        method: 'POST',
        body: JSON.stringify({
          direction: debt.direction,
          person_name: `${debt.person_name} (Salinan)`.slice(0, 80),
          amount: debt.amount,
          due_date: debt.due_date,
          note: debt.note,
        }),
      });
      toast('Catatan diduplikat');
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menduplikat catatan.', 'error');
    }
  };

  const persistReorder = async (
    nextList: Debt[],
    prevList: Debt[],
    movedId: string,
    newStatus?: Debt['status']
  ) => {
    setDebts(nextList);
    try {
      await api('/api/debts/reorder', {
        method: 'POST',
        body: JSON.stringify({
          items: nextList.map((d, idx) => ({
            id: d.id,
            sort_order: idx,
            ...(d.id === movedId && newStatus ? { status: newStatus } : {}),
          })),
        }),
      });
    } catch (err) {
      setDebts(prevList);
      toast(err instanceof Error ? err.message : 'Gagal menyimpan urutan kartu.', 'error');
    }
  };

  const handleReorderOntoCard = async (draggedId: string, targetId: string) => {
    if (!draggedId || !targetId || draggedId === targetId) return;
    const fromIdx = debts.findIndex((d) => d.id === draggedId);
    const toIdx = debts.findIndex((d) => d.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;

    const prevDebts = debts;
    const dragged = debts[fromIdx];
    const target = debts[toIdx];
    const statusChanged = viewMode === 'kanban' && dragged.status !== target.status;

    const updatedDragged: Debt = statusChanged
      ? {
          ...dragged,
          status: target.status,
          paid_amount:
            target.status === 'paid'
              ? dragged.amount
              : target.status === 'unpaid'
              ? 0
              : dragged.paid_amount >= dragged.amount
              ? Math.max(0, dragged.amount - 1)
              : dragged.paid_amount,
        }
      : dragged;

    const nextList = [...debts];
    nextList.splice(fromIdx, 1);
    const insertIdx = nextList.findIndex((d) => d.id === targetId);
    nextList.splice(insertIdx === -1 ? nextList.length : insertIdx, 0, updatedDragged);

    const indexed = nextList.map((d, i) => ({ ...d, sort_order: i }));
    await persistReorder(indexed, prevDebts, draggedId, statusChanged ? target.status : undefined);
    if (statusChanged) {
      const label = KANBAN_COLUMNS.find((c) => c.id === target.status)?.label ?? target.status;
      toast(`Dipindah ke ${label}`);
    } else {
      toast('Urutan kartu diperbarui');
    }
  };

  const handleMoveStatus = async (debtId: string, targetStatus: Debt['status']) => {
    const current = debts.find((d) => d.id === debtId);
    if (!current || current.status === targetStatus) return;

    const prevDebts = debts;
    const optimisticPaid =
      targetStatus === 'paid'
        ? current.amount
        : targetStatus === 'unpaid'
        ? 0
        : current.paid_amount >= current.amount
        ? Math.max(0, current.amount - 1)
        : current.paid_amount;

    const updated: Debt = { ...current, status: targetStatus, paid_amount: optimisticPaid };
    const without = debts.filter((d) => d.id !== debtId);
    const nextList = [...without, updated].map((d, i) => ({ ...d, sort_order: i }));

    await persistReorder(nextList, prevDebts, debtId, targetStatus);
    const label = KANBAN_COLUMNS.find((c) => c.id === targetStatus)?.label ?? targetStatus;
    toast(`Dipindah ke ${label}`);
  };

  const onDragStartCard = (e: DragEvent, id: string) => {
    setDraggingId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  };

  const onDragEndCard = () => {
    setDraggingId(null);
    setDragOverCol(null);
    setDragOverCardId(null);
  };

  const onDragOverCard = (e: DragEvent, cardId: string) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (draggingId && draggingId !== cardId && dragOverCardId !== cardId) {
      setDragOverCardId(cardId);
    }
  };

  const onDropOnCard = (e: DragEvent, targetId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const id = e.dataTransfer.getData('text/plain') || draggingId;
    setDragOverCol(null);
    setDragOverCardId(null);
    setDraggingId(null);
    if (id && id !== targetId) {
      handleReorderOntoCard(id, targetId);
    }
  };

  const onDropColumn = (e: DragEvent, status: Debt['status']) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggingId;
    setDragOverCol(null);
    setDragOverCardId(null);
    setDraggingId(null);
    if (id) handleMoveStatus(id, status);
  };

  const renderDebtCard = (item: Debt, isKanban = false) => {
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
      <div
        key={item.id}
        draggable
        onDragStart={(e) => onDragStartCard(e, item.id)}
        onDragEnd={onDragEndCard}
        onDragOver={(e) => onDragOverCard(e, item.id)}
        onDragLeave={() => {
          if (dragOverCardId === item.id) setDragOverCardId(null);
        }}
        onDrop={(e) => onDropOnCard(e, item.id)}
        className={`ledger-card flex cursor-grab flex-col justify-between p-4 transition-all active:cursor-grabbing ${
          draggingId === item.id ? 'opacity-40' : ''
        } ${
          dragOverCardId === item.id ? 'ring-2 ring-(--accent) ring-offset-2 ring-offset-(--bg-canvas)' : ''
        }`}
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-start gap-1.5">
              <GripVertical
                className="mt-0.5 h-4 w-4 shrink-0 text-(--text-muted)"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold">{item.person_name}</h3>
                {item.due_date && (
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-(--text-muted) tabular-nums">
                    <Calendar className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                    {isKanban ? formatDateShort(item.due_date) : `Jatuh tempo ${formatDateShort(item.due_date)}`}
                  </p>
                )}
              </div>
            </div>
            {(!isKanban || overdue) && (
              <span className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${badgeClass}`}>
                {badgeLabel}
              </span>
            )}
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
                  ? 'btn-secondary !min-h-[34px] px-2.5 text-xs'
                  : 'btn-primary !min-h-[34px] px-2.5 text-xs'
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
                  {isKanban ? 'Bayar' : item.direction === 'debt' ? 'Bayar Cicilan' : 'Terima Bayar'}
                </>
              )}
            </button>
          </div>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => handleDuplicateDebt(item)}
              title="Duplikat"
              aria-label={`Duplikat ${item.person_name}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-(--text-muted) hover:bg-(--bg-subtle) hover:text-(--text-primary)"
            >
              <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => openEditDebt(item)}
              title="Edit"
              aria-label={`Edit ${item.person_name}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-(--text-muted) hover:bg-(--bg-subtle) hover:text-(--text-primary)"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => handleDeleteDebt(item)}
              title="Hapus"
              aria-label={`Hapus ${item.person_name}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-(--text-muted) hover:bg-red-500/10 hover:text-(--expense)"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>
    );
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

        <div className="flex items-center gap-3">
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

          <div
            className="inline-flex rounded-lg bg-(--bg-subtle) p-1"
            role="group"
            aria-label="Mode tampilan"
          >
            <button
              type="button"
              onClick={() => handleViewChange('grid')}
              aria-label="Tampilan Grid"
              aria-pressed={viewMode === 'grid'}
              className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                viewMode === 'grid'
                  ? 'bg-(--bg-surface) text-(--text-primary) shadow-xs'
                  : 'text-(--text-secondary) hover:text-(--text-primary)'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => handleViewChange('kanban')}
              aria-label="Tampilan Kanban"
              aria-pressed={viewMode === 'kanban'}
              className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                viewMode === 'kanban'
                  ? 'bg-(--bg-surface) text-(--text-primary) shadow-xs'
                  : 'text-(--text-secondary) hover:text-(--text-primary)'
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" strokeWidth={1.75} />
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
      ) : viewMode === 'calendar' ? (
        <div className="space-y-4">
          <div className="ledger-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-(--border-hairline) px-4 py-3">
              <div className="inline-flex items-center rounded-lg border border-(--border-hairline) bg-(--bg-canvas)">
                <button
                  type="button"
                  onClick={() => changeCalMonth(-1)}
                  className="flex h-8 w-8 items-center justify-center rounded-l-lg text-(--text-secondary) hover:bg-(--bg-subtle)"
                  aria-label="Bulan sebelumnya"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
                </button>
                <span className="min-w-[120px] px-2 text-center text-xs font-semibold tabular-nums">
                  {formatMonthLabel(calMonth)}
                </span>
                <button
                  type="button"
                  onClick={() => changeCalMonth(1)}
                  className="flex h-8 w-8 items-center justify-center rounded-r-lg text-(--text-secondary) hover:bg-(--bg-subtle)"
                  aria-label="Bulan berikutnya"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
              <div className="hidden items-center gap-3 text-[11px] text-(--text-muted) sm:flex">
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-red-500" /> Belum / Telat
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-amber-500" /> Cicilan
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" /> Lunas
                </span>
              </div>
            </div>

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
                const dayDebts = dueByDate.get(cell.date) ?? [];
                const isToday = cell.date === todayISO();
                const isSelected = cell.date === selectedDate;
                const unpaidSum = dayDebts
                  .filter((d) => d.status !== 'paid')
                  .reduce((s, d) => s + Math.max(0, d.amount - d.paid_amount), 0);
                const hasOverdue = dayDebts.some((d) => isOverdue(d.due_date, d.status));
                const hasPartial = dayDebts.some((d) => d.status === 'partial');
                const allPaid = dayDebts.length > 0 && dayDebts.every((d) => d.status === 'paid');

                return (
                  <button
                    key={cell.date}
                    type="button"
                    onClick={() => {
                      if (!cell.inMonth) setCalMonth(cell.date.slice(0, 7));
                      setSelectedDate(cell.date);
                    }}
                    className={`flex min-h-[60px] flex-col items-start justify-between p-1.5 text-left transition-colors sm:min-h-[82px] sm:p-2 ${
                      isSelected
                        ? 'bg-(--bg-subtle) ring-2 ring-inset ring-(--accent)'
                        : cell.inMonth
                        ? 'bg-(--bg-surface) hover:bg-(--bg-subtle)/60'
                        : 'bg-(--bg-canvas) text-(--text-muted) opacity-55 hover:opacity-90'
                    }`}
                  >
                    <span
                      className={`inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1 text-xs font-semibold tabular-nums ${
                        isToday ? 'bg-(--accent) text-(--accent-fg)' : 'text-(--text-primary)'
                      }`}
                    >
                      {cell.day}
                    </span>

                    {dayDebts.length > 0 && (
                      <div className="mt-1 w-full">
                        <div className="hidden space-y-0.5 sm:block">
                          <span
                            className={`inline-block max-w-full truncate rounded px-1 py-0.5 text-[10px] font-semibold tabular-nums ${
                              allPaid
                                ? 'bg-emerald-500/10 text-(--income)'
                                : hasOverdue
                                ? 'bg-red-500/10 text-(--expense)'
                                : hasPartial
                                ? 'bg-amber-500/10 text-(--warning)'
                                : 'bg-red-500/10 text-(--expense)'
                            }`}
                          >
                            {allPaid
                              ? `${dayDebts.length} lunas`
                              : formatRupiahShort(unpaidSum)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 sm:hidden">
                          {allPaid ? (
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          ) : (
                            <>
                              {(hasOverdue || (!hasPartial && !allPaid)) && (
                                <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                              )}
                              {hasPartial && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                            </>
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
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold">Jatuh tempo {formatDateGroup(selectedDate)}</h2>
                <span className="rounded-md bg-(--bg-subtle) px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-(--text-muted)">
                  {selectedDateDebts.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => openNewDebtOnDate(selectedDate)}
                className="btn-secondary !min-h-[32px] px-2.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                Catat di tanggal ini
              </button>
            </div>

            {selectedDateDebts.length === 0 ? (
              <div className="ledger-card">
                <EmptyState
                  icon={CalendarDays}
                  title="Tidak ada jatuh tempo di tanggal ini"
                  description="Pilih tanggal lain yang ditandai pada kalender."
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {selectedDateDebts.map((item) => renderDebtCard(item, false))}
              </div>
            )}
          </div>

          {/* Undated debts */}
          {undatedDebts.length > 0 && (
            <div className="space-y-3 border-t border-(--border-hairline) pt-4">
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-[0.04em] text-(--text-muted)">
                  Tanpa Tanggal Jatuh Tempo
                </h2>
                <span className="rounded-md bg-(--bg-subtle) px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-(--text-muted)">
                  {undatedDebts.length}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {undatedDebts.map((item) => renderDebtCard(item, false))}
              </div>
            </div>
          )}
        </div>
      ) : viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {KANBAN_COLUMNS.map((col) => {
            const colItems = debts.filter((d) => d.status === col.id);
            const colTotal = colItems.reduce(
              (sum, d) => sum + (col.id === 'paid' ? d.amount : Math.max(0, d.amount - d.paid_amount)),
              0
            );
            const isOver = dragOverCol === col.id;
            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverCol !== col.id) setDragOverCol(col.id);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setDragOverCol(null);
                  }
                }}
                onDrop={(e) => onDropColumn(e, col.id)}
                className={`flex min-h-[220px] flex-col rounded-xl border p-3 transition-colors ${
                  isOver
                    ? 'border-dashed border-(--accent) bg-(--bg-subtle)'
                    : 'border-(--border-hairline) bg-(--bg-subtle)/40'
                }`}
              >
                <div className="mb-3 flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${col.dotClass}`} />
                    <h2 className="text-xs font-semibold uppercase tracking-[0.04em] text-(--text-secondary)">
                      {col.label}
                    </h2>
                    <span className="rounded-md bg-(--bg-surface) px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-(--text-muted)">
                      {colItems.length}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold tabular-nums text-(--text-secondary)">
                    {formatRupiah(colTotal)}
                  </span>
                </div>

                {colItems.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-(--border-hairline) px-3 py-8 text-center text-xs text-(--text-muted)">
                    Geser kartu ke sini
                  </div>
                ) : (
                  <div className="space-y-3">{colItems.map((item) => renderDebtCard(item, true))}</div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {debts.map((item) => renderDebtCard(item, false))}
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
