import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  GripVertical,
  History,
  Pencil,
  Trash2,
} from 'lucide-react';
import { daysUntil, formatCreatedAt, formatDateShort, formatRupiah, isOverdue } from '../lib/format';
import type { Debt } from '../types';

interface DebtCardContentProps {
  item: Debt;
  isKanban?: boolean;
  isDragging?: boolean;
  isOverlay?: boolean;
  dragHandleProps?: Record<string, unknown>;
  onPay?: (debt: Debt) => void;
  onDuplicate?: (debt: Debt) => void;
  onEdit?: (debt: Debt) => void;
  onDelete?: (debt: Debt) => void;
}

export function DebtCardContent({
  item,
  isKanban = false,
  isDragging = false,
  isOverlay = false,
  dragHandleProps,
  onPay,
  onDuplicate,
  onEdit,
  onDelete,
}: DebtCardContentProps) {
  const remaining = Math.max(0, item.amount - item.paid_amount);
  const pct = item.amount > 0 ? Math.min(100, Math.round((item.paid_amount / item.amount) * 100)) : 0;
  const overdue = isOverdue(item.due_date, item.status);
  const dueDays = item.due_date ? daysUntil(item.due_date) : null;

  const isPaid = item.status === 'paid';
  const isPartial = item.status === 'partial';
  const lineFillPct = isPaid ? 100 : isPartial ? Math.max(50, pct) : 0;
  const lineColor = isPaid ? 'var(--income)' : isPartial ? 'var(--warning)' : 'var(--border-hairline)';

  let timelineCenterText = 'Belum dibayar';
  let timelineCenterClass = 'text-(--text-muted)';
  if (isPaid) {
    timelineCenterText = '100% terbayar';
    timelineCenterClass = 'text-(--income)';
  } else if (isPartial) {
    timelineCenterText = `${pct}% terbayar`;
    timelineCenterClass = 'text-(--warning)';
  } else if (overdue && dueDays !== null) {
    timelineCenterText = `Lewat ${Math.abs(dueDays)} hari`;
    timelineCenterClass = 'text-(--expense)';
  } else if (dueDays === 0) {
    timelineCenterText = 'Jatuh tempo hari ini';
    timelineCenterClass = 'text-(--warning)';
  } else if (dueDays !== null && dueDays > 0) {
    timelineCenterText = `${dueDays} hari lagi`;
    timelineCenterClass = dueDays <= 7 ? 'text-(--warning)' : 'text-(--text-secondary)';
  }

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
      className={`ledger-card flex flex-col justify-between p-4 select-none transition-[border-color,box-shadow,opacity,transform] duration-200 ${
        isDragging ? 'opacity-35' : 'hover:border-(--text-muted)/45'
      } ${isOverlay ? 'scale-[1.01] shadow-lg ring-1 ring-(--accent)/40 cursor-grabbing' : ''}`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-1.5">
            {dragHandleProps ? (
              <button
                type="button"
                aria-label={`Geser ${item.person_name}`}
                className="mt-0.5 flex h-5 w-5 shrink-0 cursor-grab touch-none items-center justify-center rounded text-(--text-muted) hover:bg-(--bg-subtle) hover:text-(--text-primary) active:cursor-grabbing"
                {...dragHandleProps}
              >
                <GripVertical className="h-4 w-4" strokeWidth={1.75} />
              </button>
            ) : (
              <GripVertical
                className="mt-0.5 h-4 w-4 shrink-0 text-(--text-muted)"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            )}
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold">{item.person_name}</h3>
              {item.due_date && (
                <p className="mt-0.5 flex items-center gap-1 text-xs text-(--text-muted) tabular-nums">
                  <Calendar className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                  {isKanban ? formatDateShort(item.due_date) : `Jatuh tempo ${formatDateShort(item.due_date)}`}
                </p>
              )}
              {item.created_at && (
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-(--text-muted) tabular-nums">
                  <Clock className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                  Dicatat {formatCreatedAt(item.created_at)}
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
          <span className="text-xs text-(--text-muted) tabular-nums">dari {formatRupiah(item.amount)}</span>
        </div>

        {/* Timeline sampai lunas */}
        <div className="mt-3">
          <div className="relative flex items-center justify-between">
            {/* Base track */}
            <div className="h-1 w-full rounded-full bg-(--bg-subtle)" />
            {/* Active fill */}
            <div
              className="absolute left-0 h-1 rounded-full transition-all duration-300"
              style={{
                width: `${lineFillPct}%`,
                backgroundColor: lineColor,
              }}
            />
            {/* Step 1: Dicatat */}
            <span
              className={`absolute left-0 h-2.5 w-2.5 rounded-full border-2 border-(--bg-surface) ${
                isPaid ? 'bg-(--income)' : 'bg-(--accent)'
              }`}
              title="Dicatat"
            />
            {/* Step 2: Cicilan */}
            <span
              className={`absolute left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full border-2 border-(--bg-surface) ${
                isPaid
                  ? 'bg-(--income)'
                  : isPartial
                  ? 'bg-(--warning)'
                  : 'bg-(--border-hairline)'
              }`}
              title="Cicilan"
            />
            {/* Step 3: Lunas */}
            <span
              className={`absolute right-0 h-2.5 w-2.5 rounded-full border-2 border-(--bg-surface) transition-colors ${
                isPaid
                  ? 'bg-(--income)'
                  : overdue
                  ? 'animate-pulse-overdue bg-(--expense)'
                  : 'bg-(--border-hairline)'
              }`}
              title="Lunas"
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] font-medium tabular-nums">
            <span className="text-(--text-muted)">Dicatat</span>
            <span className={`truncate ${timelineCenterClass}`}>{timelineCenterText}</span>
            <span className={isPaid ? 'text-(--income)' : overdue ? 'text-(--expense)' : 'text-(--text-muted)'}>
              Lunas
            </span>
          </div>
        </div>

        {item.note && <p className="mt-2.5 line-clamp-2 text-xs text-(--text-secondary)">{item.note}</p>}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-(--border-hairline) pt-3">
        <button
          type="button"
          onClick={() => onPay?.(item)}
          className={
            item.status === 'paid'
              ? 'btn-secondary min-h-8.5! px-2.5 text-xs'
              : 'btn-primary min-h-8.5! px-2.5 text-xs'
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

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onDuplicate?.(item)}
            title="Duplikat"
            aria-label={`Duplikat ${item.person_name}`}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-(--text-muted) hover:bg-(--bg-subtle) hover:text-(--text-primary)"
          >
            <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => onEdit?.(item)}
            title="Edit"
            aria-label={`Edit ${item.person_name}`}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-(--text-muted) hover:bg-(--bg-subtle) hover:text-(--text-primary)"
          >
            <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => onDelete?.(item)}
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
}

interface SortableDebtCardProps {
  item: Debt;
  isKanban?: boolean;
  onPay: (debt: Debt) => void;
  onDuplicate: (debt: Debt) => void;
  onEdit: (debt: Debt) => void;
  onDelete: (debt: Debt) => void;
}

export function SortableDebtCard({
  item,
  isKanban = false,
  onPay,
  onDuplicate,
  onEdit,
  onDelete,
}: SortableDebtCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    data: { type: 'debt', status: item.status },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <DebtCardContent
        item={item}
        isKanban={isKanban}
        isDragging={isDragging}
        dragHandleProps={{ ...attributes, ...listeners }}
        onPay={onPay}
        onDuplicate={onDuplicate}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </div>
  );
}

interface DroppableKanbanColumnProps {
  id: Debt['status'];
  label: string;
  dotClass: string;
  items: Debt[];
  total: number;
  onPay: (debt: Debt) => void;
  onDuplicate: (debt: Debt) => void;
  onEdit: (debt: Debt) => void;
  onDelete: (debt: Debt) => void;
}

export function DroppableKanbanColumn({
  id,
  label,
  dotClass,
  items,
  total,
  onPay,
  onDuplicate,
  onEdit,
  onDelete,
}: DroppableKanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column-${id}`,
    data: { type: 'column', status: id },
  });

  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-60 flex-col rounded-xl border p-3 transition-colors ${
        isOver
          ? 'border-dashed border-(--accent) bg-(--bg-subtle)'
          : 'border-(--border-hairline) bg-(--bg-subtle)/40'
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${dotClass}`} />
          <h2 className="text-xs font-semibold uppercase tracking-[0.04em] text-(--text-secondary)">{label}</h2>
          <span className="rounded-md bg-(--bg-surface) px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-(--text-muted)">
            {items.length}
          </span>
        </div>
        <span className="text-[11px] font-semibold tabular-nums text-(--text-secondary)">
          {formatRupiah(total)}
        </span>
      </div>

      <SortableContext items={items.map((d) => d.id)} strategy={verticalListSortingStrategy}>
        {items.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-(--border-hairline) px-3 py-8 text-center text-xs text-(--text-muted)">
            Geser kartu ke sini
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <SortableDebtCard
                key={item.id}
                item={item}
                isKanban
                onPay={onPay}
                onDuplicate={onDuplicate}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </div>
        )}
      </SortableContext>
    </div>
  );
}
