import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Columns3,
  HandCoins,
  LayoutGrid,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  DAY_LABELS,
  buildCalendarDays,
  currentMonthISO,
  daysUntil,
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
import { LottieIcon } from '../components/LottieIcon';
import { Modal } from '../components/Modal';
import { PersonSummaryModal } from '../components/PersonSummaryModal';
import { Select } from '../components/Select';
import { EmptyState, ErrorBanner } from '../components/StateViews';
import {
  DebtCardContent,
  DroppableKanbanColumn,
  SortableDebtCard,
} from '../components/SortableDebtCard';

const KANBAN_COLUMNS: Array<{ id: Debt['status']; label: string; dotClass: string }> = [
  { id: 'unpaid', label: 'Belum Lunas', dotClass: 'bg-slate-400' },
  { id: 'partial', label: 'Cicilan', dotClass: 'bg-amber-500' },
  { id: 'paid', label: 'Lunas', dotClass: 'bg-emerald-500' },
];

const DEFAULT_COLLAPSED: Record<Debt['status'], boolean> = {
  unpaid: false,
  partial: false,
  paid: false,
};

function rebaseDebtsToVisualOrder(currentDebts: Debt[], visualDebts: Debt[]): Debt[] {
  const visualIds = new Set(visualDebts.map((d) => d.id));
  const rest = currentDebts.filter((d) => !visualIds.has(d.id));
  return [...visualDebts, ...rest];
}

const kanbanCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) {
    const cardHit = pointerCollisions.find((c) => !String(c.id).startsWith('column-'));
    return cardHit ? [cardHit] : [pointerCollisions[0]];
  }
  const rectCollisions = rectIntersection(args);
  if (rectCollisions.length > 0) {
    return rectCollisions;
  }
  return closestCenter(args);
};

function resolveTargetStatus(
  list: Debt[],
  overId: string,
  overData?: { type?: string; status?: Debt['status'] }
): Debt['status'] | null {
  if (overData?.type === 'column' && overData.status) {
    return overData.status;
  }
  if (overId.startsWith('column-')) {
    const col = overId.replace('column-', '');
    if (col === 'unpaid' || col === 'partial' || col === 'paid') return col;
  }
  const overItem = list.find((d) => d.id === overId);
  return overItem ? overItem.status : null;
}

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
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unpaid' | 'partial' | 'paid' | 'overdue'>('all');
  const [dueFilter, setDueFilter] = useState<'all' | 'overdue' | 'next7' | 'thisMonth' | 'none'>('all');
  const [sortBy, setSortBy] = useState<'custom' | 'dueAsc' | 'dueDesc' | 'amountDesc' | 'newest' | 'oldest'>('custom');
  const [activeId, setActiveId] = useState<string | null>(null);
  const dragSnapshotRef = useRef<Debt[] | null>(null);
  const [debts, setDebts] = useState<Debt[]>([]);
  const debtsRef = useRef<Debt[]>(debts);
  useEffect(() => {
    debtsRef.current = debts;
  }, [debts]);

  const [collapsedCols, setCollapsedCols] = useState<Record<Debt['status'], boolean>>(() => {
    try {
      const saved = localStorage.getItem('catatuang-kanban-collapsed');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<Record<Debt['status'], boolean>>;
        return {
          unpaid: Boolean(parsed.unpaid),
          partial: Boolean(parsed.partial),
          paid: Boolean(parsed.paid),
        };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_COLLAPSED;
  });

  const toggleCollapseCol = (status: Debt['status']) => {
    setCollapsedCols((prev) => {
      const next = { ...prev, [status]: !prev[status] };
      try {
        localStorage.setItem('catatuang-kanban-collapsed', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const activeDebt = useMemo(
    () => (activeId ? debts.find((d) => d.id === activeId) ?? null : null),
    [activeId, debts]
  );
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<Debt | null>(null);
  const [personName, setPersonName] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [useInstallments, setUseInstallments] = useState(false);
  const [installmentCount, setInstallmentCount] = useState(3);
  const [installmentInterval, setInstallmentInterval] = useState<'weekly' | 'monthly'>('monthly');
  const [installmentMode, setInstallmentMode] = useState<'divide' | 'each'>('divide');
  const [submitting, setSubmitting] = useState(false);

  const [payTarget, setPayTarget] = useState<Debt | null>(null);
  const [celebrateText, setCelebrateText] = useState<string | null>(null);
  const [payAmountStr, setPayAmountStr] = useState('');
  const [payDate, setPayDate] = useState(todayISO());
  const [payWalletId, setPayWalletId] = useState('');
  const [recordTx, setRecordTx] = useState(true);
  const [payNote, setPayNote] = useState('');
  const [splitRemainder, setSplitRemainder] = useState(false);
  const [splitDueDate, setSplitDueDate] = useState('');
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
    setUseInstallments(false);
    setInstallmentCount(3);
    setInstallmentInterval('monthly');
    setInstallmentMode('divide');
    setCreateOpen(true);
  };

  const openEditDebt = (debt: Debt) => {
    setEditingDebt(debt);
    setPersonName(debt.person_name);
    setAmountStr(formatRupiahInput(String(debt.amount)));
    setDueDate(debt.due_date ?? '');
    setNote(debt.note ?? '');
    setUseInstallments(false);
    setCreateOpen(true);
  };

  const buildInstallmentSchedule = (
    baseAmount: number,
    baseDate: string,
    count: number,
    interval: 'weekly' | 'monthly',
    mode: 'divide' | 'each'
  ) => {
    const safeCount = Math.max(2, Math.min(24, Math.floor(count) || 2));
    const perPart = mode === 'divide' ? Math.floor(baseAmount / safeCount) : baseAmount;
    const remainder = mode === 'divide' ? baseAmount - perPart * safeCount : 0;

    return Array.from({ length: safeCount }, (_, i) => {
      let itemDate: string | null = null;
      if (baseDate) {
        const [y, m, d] = baseDate.split('-').map(Number);
        const dt = new Date(y, (m || 1) - 1, d || 1);
        if (interval === 'weekly') {
          dt.setDate(dt.getDate() + i * 7);
        } else {
          dt.setMonth(dt.getMonth() + i);
        }
        itemDate = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
          dt.getDate()
        ).padStart(2, '0')}`;
      }
      return {
        index: i + 1,
        amount: i === safeCount - 1 ? perPart + remainder : perPart,
        dueDate: itemDate,
      };
    });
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
      } else if (useInstallments && installmentCount >= 2) {
        const schedule = buildInstallmentSchedule(
          amount,
          dueDate,
          installmentCount,
          installmentInterval,
          installmentMode
        );
        for (const step of schedule) {
          if (step.amount <= 0) continue;
          const prefix = note.trim() ? `${note.trim()} ` : '';
          await api('/api/debts', {
            method: 'POST',
            body: JSON.stringify({
              direction: tab,
              person_name: personName.trim(),
              amount: step.amount,
              due_date: step.dueDate,
              note: `${prefix}(Cicilan ${step.index}/${schedule.length})`.slice(0, 300),
            }),
          });
        }
        toast(`${schedule.length} catatan cicilan berhasil dibuat`);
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
      setUseInstallments(false);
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
    setSplitRemainder(false);
    setSplitDueDate('');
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
    const remaining = Math.max(0, payTarget.amount - payTarget.paid_amount);
    if (amount <= 0) {
      toast('Masukkan nominal pembayaran.', 'error');
      return;
    }
    if (amount > remaining) {
      toast(`Nominal melebihi sisa tagihan (${formatRupiah(remaining)}).`, 'error');
      return;
    }
    const afterRemaining = remaining - amount;
    const shouldSplit = splitRemainder && afterRemaining > 0;

    setSubmitting(true);
    try {
      await api(`/api/debts/${payTarget.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          amount,
          paid_date: payDate,
          wallet_id: recordTx ? payWalletId || null : null,
          record_transaction: recordTx,
          note: payNote.trim() || (shouldSplit ? 'Split payment (tahap awal)' : ''),
        }),
      });

      if (shouldSplit) {
        const settledTotal = payTarget.paid_amount + amount;
        await api(`/api/debts/${payTarget.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            person_name: payTarget.person_name,
            amount: settledTotal,
            due_date: payTarget.due_date,
            note: payTarget.note
              ? `${payTarget.note} (di-split)`.slice(0, 300)
              : 'Lunas sebagian (sisa dipisah ke catatan baru)',
          }),
        });
        await api('/api/debts', {
          method: 'POST',
          body: JSON.stringify({
            direction: payTarget.direction,
            person_name: `${payTarget.person_name} (Sisa)`.slice(0, 80),
            amount: afterRemaining,
            due_date: splitDueDate || null,
            note: payTarget.note
              ? `Sisa split dari: ${payTarget.note}`.slice(0, 300)
              : `Sisa split pembayaran ${formatDateShort(payDate)}`,
          }),
        });
        toast(`Split payment tersimpan · sisa ${formatRupiah(afterRemaining)} dipisah`);
        setCelebrateText('Split tersimpan!');
        window.setTimeout(() => setCelebrateText(null), 1600);
      } else {
        toast(afterRemaining === 0 ? 'Pembayaran lunas dicatat' : 'Pembayaran cicilan dicatat');
        if (afterRemaining === 0) {
          setCelebrateText(`${payTarget.person_name} Lunas!`);
          window.setTimeout(() => setCelebrateText(null), 1600);
        }
      }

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

  const hasActiveFilters =
    query.trim() !== '' || statusFilter !== 'all' || dueFilter !== 'all' || sortBy !== 'custom';

  const resetFilters = () => {
    setQuery('');
    setStatusFilter('all');
    setDueFilter('all');
    setSortBy('custom');
  };

  const filteredDebts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const thisMonth = currentMonthISO();

    const list = debts.filter((d) => {
      if (activeId && d.id === activeId) return true;

      if (q) {
        const hay = `${d.person_name} ${d.note ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (statusFilter === 'overdue') {
        if (!isOverdue(d.due_date, d.status)) return false;
      } else if (statusFilter !== 'all' && d.status !== statusFilter) {
        return false;
      }

      if (dueFilter === 'overdue') {
        if (!isOverdue(d.due_date, d.status)) return false;
      } else if (dueFilter === 'next7') {
        if (!d.due_date || d.status === 'paid') return false;
        const diff = daysUntil(d.due_date);
        if (diff < 0 || diff > 7) return false;
      } else if (dueFilter === 'thisMonth') {
        if (!d.due_date || !d.due_date.startsWith(thisMonth)) return false;
      } else if (dueFilter === 'none') {
        if (d.due_date) return false;
      }

      return true;
    });

    if (sortBy === 'custom') return list;

    const sorted = [...list];
    if (sortBy === 'dueAsc') {
      sorted.sort((a, b) => {
        if (!a.due_date && !b.due_date) return 0;
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return a.due_date.localeCompare(b.due_date);
      });
    } else if (sortBy === 'dueDesc') {
      sorted.sort((a, b) => {
        if (!a.due_date && !b.due_date) return 0;
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return b.due_date.localeCompare(a.due_date);
      });
    } else if (sortBy === 'amountDesc') {
      sorted.sort((a, b) => {
        const remA = a.status === 'paid' ? a.amount : Math.max(0, a.amount - a.paid_amount);
        const remB = b.status === 'paid' ? b.amount : Math.max(0, b.amount - b.paid_amount);
        return remB - remA;
      });
    } else if (sortBy === 'newest') {
      sorted.sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
    } else if (sortBy === 'oldest') {
      sorted.sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''));
    }
    return sorted;
  }, [debts, query, statusFilter, dueFilter, sortBy]);

  const dueByDate = useMemo(() => {
    const map = new Map<string, Debt[]>();
    for (const d of filteredDebts) {
      if (!d.due_date) continue;
      const arr = map.get(d.due_date) ?? [];
      arr.push(d);
      map.set(d.due_date, arr);
    }
    return map;
  }, [filteredDebts]);

  const selectedDateDebts = useMemo(
    () => filteredDebts.filter((d) => d.due_date === selectedDate),
    [filteredDebts, selectedDate]
  );

  const undatedDebts = useMemo(() => filteredDebts.filter((d) => !d.due_date), [filteredDebts]);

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
    statusUpdates: Map<string, Debt['status']>
  ) => {
    try {
      await api('/api/debts/reorder', {
        method: 'POST',
        body: JSON.stringify({
          items: nextList.map((d, idx) => ({
            id: d.id,
            sort_order: idx,
            ...(statusUpdates.has(d.id) ? { status: statusUpdates.get(d.id) } : {}),
          })),
        }),
      });
    } catch (err) {
      setDebts(prevList);
      toast(err instanceof Error ? err.message : 'Gagal menyimpan urutan kartu.', 'error');
    }
  };

  const applyStatusPaidAmount = (debt: Debt, nextStatus: Debt['status']): Debt => ({
    ...debt,
    status: nextStatus,
    paid_amount:
      nextStatus === 'paid'
        ? debt.amount
        : nextStatus === 'unpaid'
        ? 0
        : debt.paid_amount >= debt.amount
        ? Math.max(0, debt.amount - 1)
        : debt.paid_amount,
  });

  const handleDragStart = (event: DragStartEvent) => {
    const id = String(event.active.id);
    setActiveId(id);

    if (sortBy !== 'custom') {
      const rebased = rebaseDebtsToVisualOrder(debtsRef.current, filteredDebts);
      dragSnapshotRef.current = rebased;
      debtsRef.current = rebased;
      setDebts(rebased);
      setSortBy('custom');
    } else {
      dragSnapshotRef.current = debtsRef.current;
    }
  };

  const handleDragOverKanban = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;
    const activeDebtId = String(active.id);
    const overId = String(over.id);
    if (activeDebtId === overId) return;

    const prev = debtsRef.current;
    const activeIdx = prev.findIndex((d) => d.id === activeDebtId);
    if (activeIdx === -1) return;
    const activeItem = prev[activeIdx];

    const overData = over.data.current as { type?: string; status?: Debt['status'] } | undefined;
    const targetStatus = resolveTargetStatus(prev, overId, overData);
    if (!targetStatus) return;

    const isColumnContainer = overData?.type === 'column' || overId.startsWith('column-');
    const activeRect = active.rect.current.translated;
    const isBelow = activeRect ? activeRect.top > over.rect.top + over.rect.height / 2 : false;

    let next: Debt[] | null = null;

    if (activeItem.status !== targetStatus) {
      const updatedItem = applyStatusPaidAmount(activeItem, targetStatus);
      const without = prev.filter((d) => d.id !== activeDebtId);
      if (isColumnContainer) {
        next = [...without, updatedItem];
      } else {
        const overIdx = without.findIndex((d) => d.id === overId);
        const insertIdx = overIdx === -1 ? without.length : overIdx + (isBelow ? 1 : 0);
        without.splice(insertIdx, 0, updatedItem);
        next = without;
      }
    } else if (!isColumnContainer) {
      const overIdx = prev.findIndex((d) => d.id === overId);
      if (overIdx !== -1 && activeIdx !== overIdx) {
        next = arrayMove(prev, activeIdx, overIdx);
      }
    }

    if (next) {
      debtsRef.current = next;
      setDebts(next);
    }
  };

  const handleDragEndGrid = async (event: DragEndEvent) => {
    const { active, over } = event;
    const current = debtsRef.current;
    const snapshot = dragSnapshotRef.current ?? current;
    setActiveId(null);
    dragSnapshotRef.current = null;
    if (!over || active.id === over.id) return;

    const oldIdx = current.findIndex((d) => d.id === String(active.id));
    const newIdx = current.findIndex((d) => d.id === String(over.id));
    if (oldIdx === -1 || newIdx === -1) return;

    const nextList = arrayMove(current, oldIdx, newIdx).map((d, i) => ({ ...d, sort_order: i }));
    debtsRef.current = nextList;
    setDebts(nextList);
    await persistReorder(nextList, snapshot, new Map());
    toast('Urutan kartu diperbarui');
  };

  const handleDragEndKanban = async (event: DragEndEvent) => {
    const { active, over } = event;
    let current = debtsRef.current;
    const snapshot = dragSnapshotRef.current ?? current;
    setActiveId(null);
    dragSnapshotRef.current = null;

    if (!over) {
      debtsRef.current = snapshot;
      setDebts(snapshot);
      return;
    }

    const activeDebtId = String(active.id);
    const overId = String(over.id);
    const prevItem = snapshot.find((d) => d.id === activeDebtId);
    let currItem = current.find((d) => d.id === activeDebtId);
    if (!prevItem || !currItem) return;

    // Safeguard for fast flicks where onDragOver was skipped for the final target
    const overData = over.data.current as { type?: string; status?: Debt['status'] } | undefined;
    const finalTargetStatus = resolveTargetStatus(current, overId, overData);
    if (finalTargetStatus && currItem.status !== finalTargetStatus) {
      const updatedItem = applyStatusPaidAmount(currItem, finalTargetStatus);
      const without = current.filter((d) => d.id !== activeDebtId);
      const isColumnContainer = overData?.type === 'column' || overId.startsWith('column-');
      if (isColumnContainer) {
        current = [...without, updatedItem];
      } else {
        const overIdx = without.findIndex((d) => d.id === overId);
        without.splice(overIdx === -1 ? without.length : overIdx, 0, updatedItem);
        current = without;
      }
      currItem = updatedItem;
    }

    const orderChanged = snapshot.some((d, i) => current[i]?.id !== d.id);
    const statusChanged = prevItem.status !== currItem.status;
    if (!orderChanged && !statusChanged) return;

    const indexed = current.map((d, i) => ({ ...d, sort_order: i }));
    const statusUpdates = new Map<string, Debt['status']>();
    if (statusChanged) statusUpdates.set(activeDebtId, currItem.status);

    debtsRef.current = indexed;
    setDebts(indexed);
    if (statusChanged && statusFilter !== 'all') {
      setStatusFilter('all');
    }
    await persistReorder(indexed, snapshot, statusUpdates);

    if (statusChanged) {
      const label = KANBAN_COLUMNS.find((c) => c.id === currItem.status)?.label ?? currItem.status;
      toast(`Dipindah ke ${label}`);
    } else {
      toast('Urutan kartu diperbarui');
    }
  };

  const handleQuickMoveStatus = async (debt: Debt, nextStatus: Debt['status']) => {
    if (debt.status === nextStatus) return;
    const snapshot = debtsRef.current;
    const updatedItem = applyStatusPaidAmount(debt, nextStatus);
    const without = snapshot.filter((d) => d.id !== debt.id);
    const nextList = [updatedItem, ...without].map((d, i) => ({ ...d, sort_order: i }));

    debtsRef.current = nextList;
    setDebts(nextList);
    if (statusFilter !== 'all') {
      setStatusFilter('all');
    }
    const statusUpdates = new Map<string, Debt['status']>([[debt.id, nextStatus]]);
    await persistReorder(nextList, snapshot, statusUpdates);
    const label = KANBAN_COLUMNS.find((c) => c.id === nextStatus)?.label ?? nextStatus;
    toast(`Dipindah ke ${label}`);
  };

  const handleDragCancel = () => {
    if (dragSnapshotRef.current) {
      debtsRef.current = dragSnapshotRef.current;
      setDebts(dragSnapshotRef.current);
    }
    setActiveId(null);
    dragSnapshotRef.current = null;
  };

  const renderStaticCard = (item: Debt) => (
    <DebtCardContent
      key={item.id}
      item={item}
      onPay={openPaymentModal}
      onDuplicate={handleDuplicateDebt}
      onEdit={openEditDebt}
      onDelete={handleDeleteDebt}
    />
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] md:text-[22px]">Hutang & Piutang</h1>
          <p className="text-xs text-(--text-secondary)">Pantau tagihan, cicilan, dan tanggal jatuh tempo</p>
        </div>
        <div className="flex items-center gap-2">
          {debts.length > 0 && (
            <button
              type="button"
              onClick={() => setSummaryOpen(true)}
              className="btn-secondary min-h-9.5! text-xs"
            >
              <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
              Rekap per Orang
            </button>
          )}
          <button type="button" onClick={openNewDebt} className="btn-primary min-h-9.5! text-xs">
            <Plus className="h-4 w-4" strokeWidth={2} />
            {tab === 'debt' ? 'Catat Hutang' : 'Catat Piutang'}
          </button>
        </div>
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
              className={`min-h-9 rounded-md px-3.5 text-xs font-semibold transition-colors ${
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

      {/* Filter Bar */}
      {debts.length > 0 && (
        <div className="ledger-card space-y-2.5 p-3.5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--text-muted)" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama / catatan..."
                className="ledger-input min-h-10! pl-9"
              />
            </div>

            <Select
              value={statusFilter}
              onChange={(v) => setStatusFilter(v as typeof statusFilter)}
              ariaLabel="Filter status"
              options={[
                { value: 'all', label: 'Semua status' },
                { value: 'unpaid', label: 'Belum Lunas' },
                { value: 'partial', label: 'Cicilan' },
                { value: 'paid', label: 'Lunas' },
                { value: 'overdue', label: 'Jatuh Tempo (Telat)' },
              ]}
            />

            <Select
              value={dueFilter}
              onChange={(v) => setDueFilter(v as typeof dueFilter)}
              ariaLabel="Filter jatuh tempo"
              options={[
                { value: 'all', label: 'Semua jatuh tempo' },
                { value: 'overdue', label: 'Lewat jatuh tempo' },
                { value: 'next7', label: '7 hari ke depan' },
                { value: 'thisMonth', label: 'Bulan ini' },
                { value: 'none', label: 'Tanpa tanggal' },
              ]}
            />

            <Select
              value={sortBy}
              onChange={(v) => setSortBy(v as typeof sortBy)}
              ariaLabel="Urutkan"
              options={[
                { value: 'custom', label: 'Urutan kustom' },
                { value: 'dueAsc', label: 'Jatuh tempo terdekat' },
                { value: 'dueDesc', label: 'Jatuh tempo terlama' },
                { value: 'newest', label: 'Dicatat terbaru' },
                { value: 'oldest', label: 'Dicatat terlama' },
                { value: 'amountDesc', label: 'Nominal terbesar' },
              ]}
            />
          </div>

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
              <span className="text-(--text-secondary) tabular-nums">
                Menampilkan <strong className="text-(--text-primary)">{filteredDebts.length}</strong> dari{' '}
                {debts.length} catatan
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-(--text-secondary) transition-colors hover:bg-(--bg-subtle) hover:text-(--text-primary)"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                Reset filter
              </button>
            </div>
          )}
        </div>
      )}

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
                className="btn-primary min-h-9.5! text-xs"
              >
                <Plus className="h-4 w-4" strokeWidth={2} />
                {tab === 'debt' ? 'Catat Hutang' : 'Catat Piutang'}
              </button>
            }
          />
        </div>
      ) : filteredDebts.length === 0 ? (
        <div className="ledger-card">
          <EmptyState
            icon={Search}
            title="Tidak ada catatan yang cocok"
            description="Coba ubah kata kunci pencarian atau reset filter yang aktif."
            action={
              <button type="button" onClick={resetFilters} className="btn-secondary min-h-9.5! text-xs">
                <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                Reset Filter
              </button>
            }
          />
        </div>
      ) : viewMode === 'calendar' ? (
        <div key={`${tab}-calendar`} className="animate-card-in space-y-4">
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
                <span className="min-w-30 px-2 text-center text-xs font-semibold tabular-nums">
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
                className="btn-secondary min-h-8! px-2.5 text-xs"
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
                {selectedDateDebts.map(renderStaticCard)}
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
                {undatedDebts.map(renderStaticCard)}
              </div>
            </div>
          )}
        </div>
      ) : viewMode === 'kanban' ? (
        <DndContext
          sensors={sensors}
          collisionDetection={kanbanCollisionDetection}
          onDragStart={handleDragStart}
          onDragOver={handleDragOverKanban}
          onDragEnd={handleDragEndKanban}
          onDragCancel={handleDragCancel}
        >
          <div key={`${tab}-kanban`} className="animate-card-in grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
            {KANBAN_COLUMNS.map((col) => {
              const colItems = filteredDebts.filter((d) => d.status === col.id);
              const colTotal = colItems.reduce(
                (sum, d) => sum + (col.id === 'paid' ? d.amount : Math.max(0, d.amount - d.paid_amount)),
                0
              );
              return (
                <DroppableKanbanColumn
                  key={col.id}
                  id={col.id}
                  label={col.label}
                  dotClass={col.dotClass}
                  items={colItems}
                  total={colTotal}
                  collapsed={collapsedCols[col.id]}
                  onToggleCollapse={() => toggleCollapseCol(col.id)}
                  onQuickAdd={col.id === 'unpaid' ? openNewDebt : undefined}
                  onPay={openPaymentModal}
                  onDuplicate={handleDuplicateDebt}
                  onEdit={openEditDebt}
                  onDelete={handleDeleteDebt}
                  onMoveStatus={handleQuickMoveStatus}
                />
              );
            })}
          </div>
          {createPortal(
            <DragOverlay>
              {activeDebt ? <DebtCardContent item={activeDebt} isKanban isOverlay /> : null}
            </DragOverlay>,
            document.body
          )}
        </DndContext>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEndGrid}
          onDragCancel={handleDragCancel}
        >
          <SortableContext items={filteredDebts.map((d) => d.id)} strategy={rectSortingStrategy}>
            <div key={`${tab}-grid`} className="animate-card-in grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredDebts.map((item) => (
                <SortableDebtCard
                  key={item.id}
                  item={item}
                  onPay={openPaymentModal}
                  onDuplicate={handleDuplicateDebt}
                  onEdit={openEditDebt}
                  onDelete={handleDeleteDebt}
                />
              ))}
            </div>
          </SortableContext>
          {createPortal(
            <DragOverlay>
              {activeDebt ? <DebtCardContent item={activeDebt} isOverlay /> : null}
            </DragOverlay>,
            document.body
          )}
        </DndContext>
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

          {!editingDebt && (
            <div className="space-y-3 rounded-lg border border-(--border-hairline) bg-(--bg-subtle)/30 p-3">
              <label className="flex cursor-pointer items-start gap-2.5 text-xs">
                <input
                  type="checkbox"
                  checked={useInstallments}
                  onChange={(e) => setUseInstallments(e.target.checked)}
                  className="mt-0.5 accent-(--accent)"
                />
                <span>
                  <strong className="block font-medium text-(--text-primary)">
                    Bagi jadi beberapa cicilan (N×)
                  </strong>
                  <span className="text-(--text-muted)">
                    Buat beberapa card otomatis lengkap dengan jadwal jatuh tempo.
                  </span>
                </span>
              </label>

              {useInstallments && (
                <div className="space-y-2.5 border-t border-(--border-hairline) pt-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="inst-count" className="mb-1 block text-[11px] font-medium text-(--text-secondary)">
                        Jumlah Cicilan
                      </label>
                      <input
                        id="inst-count"
                        type="number"
                        min={2}
                        max={24}
                        value={installmentCount}
                        onChange={(e) => setInstallmentCount(Math.max(2, Math.min(24, Number(e.target.value) || 2)))}
                        className="ledger-input min-h-9.5! tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="inst-interval" className="mb-1 block text-[11px] font-medium text-(--text-secondary)">
                        Interval
                      </label>
                      <Select
                        id="inst-interval"
                        value={installmentInterval}
                        onChange={(v) => setInstallmentInterval(v as 'weekly' | 'monthly')}
                        buttonClassName="min-h-9.5! text-xs"
                        options={[
                          { value: 'monthly', label: 'Bulanan' },
                          { value: 'weekly', label: 'Mingguan' },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-(--bg-subtle) p-1">
                    {(
                      [
                        { id: 'divide', label: 'Total dibagi rata' },
                        { id: 'each', label: 'Nominal per cicilan' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setInstallmentMode(m.id)}
                        className={`min-h-8 rounded-md px-2 text-[11px] font-semibold transition-colors ${
                          installmentMode === m.id
                            ? 'bg-(--bg-surface) text-(--text-primary) shadow-xs'
                            : 'text-(--text-secondary) hover:text-(--text-primary)'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {parseRupiahInput(amountStr) > 0 && (() => {
                    const preview = buildInstallmentSchedule(
                      parseRupiahInput(amountStr),
                      dueDate,
                      installmentCount,
                      installmentInterval,
                      installmentMode
                    );
                    const totalGen = preview.reduce((s, x) => s + x.amount, 0);
                    return (
                      <div className="rounded-lg bg-(--bg-surface) px-3 py-2 text-[11px] text-(--text-secondary) tabular-nums">
                        <p className="font-semibold text-(--text-primary)">
                          Preview: {preview.length}× · Total {formatRupiah(totalGen)}
                        </p>
                        <p className="mt-0.5 text-(--text-muted)">
                          {preview
                            .slice(0, 3)
                            .map((p) => `${formatRupiah(p.amount)}${p.dueDate ? ` (${formatDateShort(p.dueDate)})` : ''}`)
                            .join(' · ')}
                          {preview.length > 3 ? ` · +${preview.length - 3} lainnya` : ''}
                        </p>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          )}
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

            {payTarget.status !== 'paid' && (() => {
              const payRemaining = Math.max(0, payTarget.amount - payTarget.paid_amount);
              const payAmountNum = parseRupiahInput(payAmountStr);
              const payAfter = payRemaining - payAmountNum;
              const splitPresets = [
                { label: '25%', value: Math.max(1, Math.round(payRemaining * 0.25)) },
                { label: '50% (Setengah)', value: Math.max(1, Math.round(payRemaining * 0.5)) },
                { label: '75%', value: Math.max(1, Math.round(payRemaining * 0.75)) },
                { label: 'Lunas', value: payRemaining },
              ];

              return (
                <form onSubmit={handleAddPayment} className="space-y-3.5">
                  <div>
                    <label htmlFor="pay-amount" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                      Nominal Bayar
                    </label>
                    <AmountInput id="pay-amount" value={payAmountStr} onChange={setPayAmountStr} required autoFocus />

                    {/* Split payment quick buttons */}
                    <div className="mt-2 grid grid-cols-4 gap-1.5">
                      {splitPresets.map((preset) => {
                        const active = payAmountNum === preset.value;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => setPayAmountStr(formatRupiahInput(String(preset.value)))}
                            className={`min-h-8 rounded-lg border px-1.5 text-[11px] font-semibold transition-colors ${
                              active
                                ? 'border-(--accent) bg-(--bg-subtle) text-(--text-primary)'
                                : 'border-(--border-hairline) bg-(--bg-surface) text-(--text-secondary) hover:bg-(--bg-subtle)/70 hover:text-(--text-primary)'
                            }`}
                          >
                            {preset.label === '50% (Setengah)' ? '50%' : preset.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Live remainder preview */}
                    <p
                      className={`mt-2 text-[11px] font-medium tabular-nums ${
                        payAmountNum <= 0
                          ? 'text-(--text-muted)'
                          : payAfter < 0
                          ? 'text-(--expense)'
                          : payAfter === 0
                          ? 'text-(--income)'
                          : 'text-(--warning)'
                      }`}
                    >
                      {payAmountNum <= 0
                        ? 'Pilih preset split (25%, 50%, 75%) atau isi nominal manual.'
                        : payAfter < 0
                        ? `Melebihi sisa tagihan sebesar ${formatRupiah(Math.abs(payAfter))}`
                        : payAfter === 0
                        ? 'Pembayaran ini akan melunasi tagihan.'
                        : splitRemainder
                        ? `Tagihan ini lunas · sisa ${formatRupiah(payAfter)} dipisah ke catatan baru.`
                        : `Sisa setelah bayar: ${formatRupiah(payAfter)} (status jadi Cicilan).`}
                    </p>
                  </div>

                  {payAmountNum > 0 && payAfter > 0 && (
                    <div className="space-y-2.5 rounded-lg border border-(--border-hairline) bg-(--bg-subtle)/30 p-3">
                      <label className="flex cursor-pointer items-start gap-2.5 text-xs">
                        <input
                          type="checkbox"
                          checked={splitRemainder}
                          onChange={(e) => setSplitRemainder(e.target.checked)}
                          className="mt-0.5 accent-(--accent)"
                        />
                        <span>
                          <strong className="block font-medium text-(--text-primary)">
                            Pisahkan sisa ({formatRupiah(payAfter)}) ke catatan baru
                          </strong>
                          <span className="text-(--text-muted)">
                            Bagian yang dibayar sekarang jadi Lunas, sisanya jadi card terpisah.
                          </span>
                        </span>
                      </label>

                      {splitRemainder && (
                        <div>
                          <label
                            htmlFor="split-due"
                            className="mb-1 block text-[11px] font-medium text-(--text-secondary)"
                          >
                            Jatuh tempo sisa tagihan (opsional)
                          </label>
                          <input
                            id="split-due"
                            type="date"
                            value={splitDueDate}
                            onChange={(e) => setSplitDueDate(e.target.value)}
                            className="ledger-input min-h-9.5! tabular-nums"
                          />
                        </div>
                      )}
                    </div>
                  )}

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
                        placeholder={payAfter > 0 ? 'Mis. Bayar setengah dulu' : 'Mis. Pelunasan'}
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
                      <Select
                        id="pay-wallet"
                        value={payWalletId}
                        onChange={setPayWalletId}
                        options={wallets.map((w) => ({
                          value: w.id,
                          label: `${w.name} (${formatRupiah(w.balance)})`,
                        }))}
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || payAmountNum <= 0 || payAfter < 0}
                    className="btn-primary w-full"
                  >
                    {submitting
                      ? 'Menyimpan...'
                      : splitRemainder && payAfter > 0
                      ? `Bayar ${formatRupiah(payAmountNum)} & Pisah Sisa`
                      : payAfter === 0 && payAmountNum > 0
                      ? 'Lunasi Pembayaran'
                      : 'Simpan Cicilan'}
                  </button>
                </form>
              );
            })()}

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
      <PersonSummaryModal
        open={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        debts={debts}
        direction={tab}
      />

      {celebrateText &&
        createPortal(
          <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="animate-modal-in flex flex-col items-center gap-1.5 rounded-2xl border border-(--border-hairline) bg-(--bg-surface) px-8 py-6 shadow-lg">
              <LottieIcon preset="success" size={88} loop={false} />
              <p className="text-sm font-semibold text-(--text-primary)">{celebrateText}</p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
