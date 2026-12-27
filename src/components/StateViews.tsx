import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { AlertCircle, RotateCw } from 'lucide-react';
import { LottieIcon } from './LottieIcon';

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  useLottie = true,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  useLottie?: boolean;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      {useLottie ? (
        <LottieIcon preset="empty" size={76} className="mb-1" />
      ) : (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-(--bg-subtle) text-(--text-muted)">
          <Icon className="h-5 w-5" strokeWidth={1.75} />
        </div>
      )}
      <p className="text-sm font-medium text-(--text-primary)">{title}</p>
      {description && <p className="mt-1 max-w-xs text-xs text-(--text-secondary)">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-red-500/25 bg-red-500/5 px-4 py-3 text-sm">
      <div className="flex items-center gap-2.5 text-(--expense)">
        <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-(--border-hairline) bg-(--bg-surface) px-2.5 py-1.5 text-xs font-medium text-(--text-primary) hover:bg-(--bg-subtle)"
        >
          <RotateCw className="h-3.5 w-3.5" strokeWidth={1.75} />
          Coba lagi
        </button>
      )}
    </div>
  );
}
