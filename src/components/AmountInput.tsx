import { formatRupiahInput } from '../lib/format';

interface AmountInputProps {
  id?: string;
  value: string;
  onChange: (formatted: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  required?: boolean;
}

export function AmountInput({
  id,
  value,
  onChange,
  placeholder = '0',
  autoFocus,
  required,
}: AmountInputProps) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-[var(--text-muted)]">
        Rp
      </span>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoFocus={autoFocus}
        required={required}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(formatRupiahInput(e.target.value))}
        className="ledger-input pl-9 text-base font-semibold tabular-nums"
      />
    </div>
  );
}
