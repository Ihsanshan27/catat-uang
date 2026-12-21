const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
});

export function formatRupiah(amount: number, opts?: { signed?: boolean; positive?: boolean }): string {
  const rounded = Math.round(Number(amount) || 0);
  const abs = rupiahFormatter.format(Math.abs(rounded));
  if (opts?.signed) {
    if (rounded < 0 || opts.positive === false) return `-Rp ${abs}`;
    if (rounded > 0 || opts.positive === true) return `+Rp ${abs}`;
  }
  return rounded < 0 ? `-Rp ${abs}` : `Rp ${abs}`;
}

export function formatRupiahShort(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')}jt`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}rb`;
  return `${sign}${abs}`;
}

export function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

export function formatRupiahInput(raw: string): string {
  const num = parseRupiahInput(raw);
  return num > 0 ? rupiahFormatter.format(num) : '';
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonthISO(): string {
  return todayISO().slice(0, 7);
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTH_FULL = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatMonthShort(ym: string): string {
  const [, m] = ym.split('-').map(Number);
  return MONTH_NAMES[(m || 1) - 1] ?? ym;
}

export function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTH_FULL[(m || 1) - 1] ?? ''} ${y ?? ''}`;
}

export function formatDateGroup(dateStr: string): string {
  const today = todayISO();
  if (dateStr === today) return 'Hari ini';

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(
    yesterday.getDate()
  ).padStart(2, '0')}`;
  if (dateStr === yStr) return 'Kemarin';

  const [y, m, d] = dateStr.split('-').map(Number);
  return `${d} ${MONTH_NAMES[(m || 1) - 1]} ${y}`;
}

export function formatDateShort(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${d} ${MONTH_NAMES[(m || 1) - 1]} ${y}`;
}

export function formatCreatedAt(dateTimeStr: string): string {
  if (!dateTimeStr) return '';
  const iso = dateTimeStr.includes('T')
    ? dateTimeStr
    : `${dateTimeStr.replace(' ', 'T')}Z`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return dateTimeStr;
  const d = date.getDate();
  const m = MONTH_NAMES[date.getMonth()];
  const y = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${d} ${m} ${y}, ${hh}:${mm}`;
}

export function isOverdue(dueDate: string | null, status: string): boolean {
  if (!dueDate || status === 'paid') return false;
  return dueDate < todayISO();
}

export function daysUntil(dateStr: string): number {
  const now = new Date(todayISO() + 'T00:00:00');
  const target = new Date(dateStr + 'T00:00:00');
  return Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export const DAY_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export function buildCalendarDays(monthISO: string): Array<{ date: string; day: number; inMonth: boolean }> {
  const [y, m] = monthISO.split('-').map(Number);
  const firstDay = new Date(y, m - 1, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(y, m, 0).getDate();
  const prevMonthDays = new Date(y, m - 1, 0).getDate();

  const cells: Array<{ date: string; day: number; inMonth: boolean }> = [];

  for (let i = startOffset - 1; i >= 0; i--) {
    const day = prevMonthDays - i;
    const d = new Date(y, m - 2, day);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    cells.push({ date: iso, day, inMonth: false });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({ date: iso, day, inMonth: true });
  }

  const remainder = cells.length % 7;
  if (remainder !== 0) {
    const fill = 7 - remainder;
    for (let day = 1; day <= fill; day++) {
      const d = new Date(y, m, day);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      cells.push({ date: iso, day, inMonth: false });
    }
  }

  return cells;
}
