import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  ArrowLeftRight,
  HandCoins,
  LayoutDashboard,
  Moon,
  Plus,
  Settings,
  Sun,
  Wallet,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { TransactionModal } from './TransactionModal';

const NAV_ITEMS = [
  { to: '/', label: 'Ringkasan', icon: LayoutDashboard },
  { to: '/transaksi', label: 'Transaksi', icon: ArrowLeftRight },
  { to: '/hutang', label: 'Hutang', icon: HandCoins },
  { to: '/dompet', label: 'Dompet', icon: Wallet },
  { to: '/pengaturan', label: 'Pengaturan', icon: Settings },
];

export function Layout({ children, onDataChanged }: { children: ReactNode; onDataChanged?: () => void }) {
  const { theme, toggleTheme } = useTheme();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const location = useLocation();

  const currentNav = NAV_ITEMS.find((item) =>
    item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return;
      if (e.key.toLowerCase() === 'n') {
        if (!quickAddOpen && !document.querySelector('[role="dialog"]')) {
          e.preventDefault();
          setQuickAddOpen(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quickAddOpen]);

  return (
    <div className="min-h-screen bg-(--bg-canvas) text-(--text-primary)">
      {/* Desktop Sidebar */}
      <aside className="print:hidden fixed inset-y-0 left-0 z-20 hidden w-[232px] flex-col border-r border-(--border-hairline) bg-(--bg-surface) lg:flex">
        <div className="flex h-16 items-center gap-2.5 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-(--accent) text-(--accent-fg)">
            <Wallet className="h-4 w-4" strokeWidth={2} />
          </div>
          <span className="text-[15px] font-semibold tracking-[-0.02em]">CatatUang</span>
        </div>

        <div className="px-3 pb-3">
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="btn-primary w-full"
          >
            <Plus className="h-4 w-4" strokeWidth={2.25} />
            Catat Transaksi
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 px-3 py-2" aria-label="Menu utama">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex min-h-[40px] items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-(--bg-subtle) text-(--text-primary)'
                    : 'text-(--text-secondary) hover:bg-(--bg-subtle)/60 hover:text-(--text-primary)'
                }`
              }
            >
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-(--border-hairline) p-3">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-(--text-secondary) transition-colors hover:bg-(--bg-subtle) hover:text-(--text-primary)"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-[18px] w-[18px]" strokeWidth={1.75} />
                Mode Terang
              </>
            ) : (
              <>
                <Moon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                Mode Gelap
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="print:hidden sticky top-0 z-20 flex h-14 items-center justify-between border-b border-(--border-hairline) bg-(--bg-surface) px-4 lg:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-(--accent) text-(--accent-fg)">
            <Wallet className="h-3.5 w-3.5" strokeWidth={2} />
          </div>
          <span className="text-[15px] font-semibold tracking-[-0.02em]">
            {currentNav?.label ?? 'CatatUang'}
          </span>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-(--text-secondary) hover:bg-(--bg-subtle)"
        >
          {theme === 'dark' ? (
            <Sun className="h-[18px] w-[18px]" strokeWidth={1.75} />
          ) : (
            <Moon className="h-[18px] w-[18px]" strokeWidth={1.75} />
          )}
        </button>
      </header>

      {/* Main Content */}
      <main className="lg:pl-[232px] print:pl-0">
        <div
          key={location.pathname}
          className="animate-page-in mx-auto max-w-[1120px] px-4 py-5 pb-24 md:px-6 md:py-7 lg:px-8 lg:pb-10 print:max-w-none print:p-0"
        >
          {children}
        </div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Navigasi bawah"
        className="print:hidden fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-(--border-hairline) bg-(--bg-surface) px-2 lg:hidden"
      >
        <MobileNavItem to="/" label="Ringkasan" icon={LayoutDashboard} end />
        <MobileNavItem to="/transaksi" label="Transaksi" icon={ArrowLeftRight} />
        <button
          type="button"
          onClick={() => setQuickAddOpen(true)}
          aria-label="Catat transaksi baru"
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-(--accent) text-(--accent-fg) transition-colors hover:bg-(--accent-hover)"
        >
          <Plus className="h-5 w-5" strokeWidth={2.25} />
        </button>
        <MobileNavItem to="/hutang" label="Hutang" icon={HandCoins} />
        <MobileNavItem to="/pengaturan" label="Lainnya" icon={Settings} />
      </nav>

      <TransactionModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onSaved={() => {
          onDataChanged?.();
          window.dispatchEvent(new CustomEvent('catatuang:refresh'));
        }}
      />
    </div>
  );
}

function MobileNavItem({
  to,
  label,
  icon: Icon,
  end,
}: {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-medium transition-colors ${
          isActive ? 'text-(--accent)' : 'text-(--text-muted)'
        }`
      }
    >
      <Icon className="h-[19px] w-[19px]" strokeWidth={1.75} />
      <span>{label}</span>
    </NavLink>
  );
}
