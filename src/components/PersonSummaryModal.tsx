import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Copy, Users } from 'lucide-react';
import { formatDateShort, formatRupiah, isOverdue } from '../lib/format';
import { useToast } from '../context/ToastContext';
import type { Debt } from '../types';
import { Modal } from './Modal';
import { EmptyState } from './StateViews';

interface PersonSummaryModalProps {
  open: boolean;
  onClose: () => void;
  debts: Debt[];
  direction: 'debt' | 'receivable';
}

interface PersonGroup {
  key: string;
  name: string;
  items: Debt[];
  unpaidItems: Debt[];
  totalAmount: number;
  totalPaid: number;
  totalRemaining: number;
  hasOverdue: boolean;
}

export function PersonSummaryModal({ open, onClose, debts, direction }: PersonSummaryModalProps) {
  const { toast } = useToast();
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const groups = useMemo<PersonGroup[]>(() => {
    const map = new Map<string, PersonGroup>();
    for (const item of debts) {
      const displayName = item.person_name.replace(/\s*\((Salinan|Sisa)\)\s*$/i, '').trim() || item.person_name;
      const key = displayName.toLowerCase();
      let group = map.get(key);
      if (!group) {
        group = {
          key,
          name: displayName,
          items: [],
          unpaidItems: [],
          totalAmount: 0,
          totalPaid: 0,
          totalRemaining: 0,
          hasOverdue: false,
        };
        map.set(key, group);
      }
      group.items.push(item);
      group.totalAmount += item.amount;
      group.totalPaid += Math.min(item.amount, item.paid_amount);
      if (item.status !== 'paid') {
        group.unpaidItems.push(item);
        group.totalRemaining += Math.max(0, item.amount - item.paid_amount);
        if (isOverdue(item.due_date, item.status)) {
          group.hasOverdue = true;
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalRemaining - a.totalRemaining);
  }, [debts]);

  const handleCopySummary = async (group: PersonGroup) => {
    const title =
      direction === 'receivable'
        ? `Halo ${group.name}, ini rekap catatan piutang saat ini:`
        : `Rekap catatan hutang ke ${group.name}:`;

    const activeList = group.unpaidItems.length > 0 ? group.unpaidItems : group.items;
    const lines = activeList.map((item, idx) => {
      const rem = Math.max(0, item.amount - item.paid_amount);
      const due = item.due_date ? ` (jatuh tempo ${formatDateShort(item.due_date)})` : '';
      const note = item.note ? ` - ${item.note}` : '';
      const status = item.status === 'paid' ? ' [Lunas]' : '';
      return `${idx + 1}. ${formatRupiah(item.status === 'paid' ? item.amount : rem)}${note}${due}${status}`;
    });

    const footer =
      group.totalRemaining > 0
        ? `\nTotal sisa belum lunas: ${formatRupiah(group.totalRemaining)}`
        : `\nSemua catatan sudah lunas. Terima kasih!`;

    const text = [title, '', ...lines, footer].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(group.key);
      toast(`Rekap ${group.name} disalin ke clipboard`);
      window.setTimeout(() => setCopiedKey((prev) => (prev === group.key ? null : prev)), 2000);
    } catch {
      toast('Gagal menyalin teks. Coba izinkan akses clipboard.', 'error');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={direction === 'debt' ? 'Rekap Hutang per Orang' : 'Rekap Piutang per Orang'}
      maxWidthClass="max-w-lg"
    >
      {groups.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Belum ada data"
          description="Catat hutang atau piutang terlebih dahulu untuk melihat rekap per orang."
        />
      ) : (
        <div className="space-y-2.5">
          {groups.map((group) => {
            const expanded = expandedKey === group.key;
            const copied = copiedKey === group.key;
            const pct =
              group.totalAmount > 0 ? Math.min(100, Math.round((group.totalPaid / group.totalAmount) * 100)) : 0;

            return (
              <div
                key={group.key}
                className="overflow-hidden rounded-xl border border-(--border-hairline) bg-(--bg-surface)"
              >
                <div className="flex items-center justify-between gap-2 px-3.5 py-3">
                  <button
                    type="button"
                    onClick={() => setExpandedKey(expanded ? null : group.key)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    {expanded ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-(--text-muted)" strokeWidth={1.75} />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-(--text-muted)" strokeWidth={1.75} />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-(--text-primary)">{group.name}</span>
                        {group.hasOverdue && (
                          <span className="shrink-0 rounded-md bg-red-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-(--expense)">
                            Telat
                          </span>
                        )}
                        {group.totalRemaining === 0 && (
                          <span className="shrink-0 rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-(--income)">
                            Lunas
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-(--text-muted) tabular-nums">
                        {group.unpaidItems.length} aktif · {group.items.length} total catatan · {pct}% terbayar
                      </p>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-2">
                    <div className="text-right">
                      <p
                        className={`text-sm font-semibold tabular-nums ${
                          group.totalRemaining === 0
                            ? 'text-(--income)'
                            : direction === 'debt'
                            ? 'text-(--expense)'
                            : 'text-(--text-primary)'
                        }`}
                      >
                        {formatRupiah(group.totalRemaining)}
                      </p>
                      <p className="text-[10px] text-(--text-muted) tabular-nums">
                        dari {formatRupiah(group.totalAmount)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopySummary(group)}
                      title="Salin rekap untuk WhatsApp"
                      aria-label={`Salin rekap ${group.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-(--border-hairline) text-(--text-secondary) transition-colors hover:bg-(--bg-subtle) hover:text-(--text-primary)"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-(--income)" strokeWidth={2.25} />
                      ) : (
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="divide-y divide-(--border-hairline) border-t border-(--border-hairline) bg-(--bg-subtle)/30">
                    {group.items.map((item) => {
                      const rem = Math.max(0, item.amount - item.paid_amount);
                      return (
                        <div key={item.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs">
                          <div className="min-w-0">
                            <p className="truncate font-medium text-(--text-primary)">
                              {item.note || item.person_name}
                            </p>
                            <p className="text-[11px] text-(--text-muted) tabular-nums">
                              {item.due_date ? `Jatuh tempo ${formatDateShort(item.due_date)}` : 'Tanpa jatuh tempo'}
                              {item.status === 'partial' ? ` · terbayar ${formatRupiah(item.paid_amount)}` : ''}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 font-semibold tabular-nums ${
                              item.status === 'paid' ? 'text-(--income)' : 'text-(--text-primary)'
                            }`}
                          >
                            {item.status === 'paid' ? 'Lunas' : formatRupiah(rem)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
