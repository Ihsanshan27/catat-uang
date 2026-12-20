import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, LogOut, Moon, Sun, Upload, Wallet } from 'lucide-react';
import { api } from '../lib/api';
import { todayISO } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

export function SettingsPage() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const handleExport = async () => {
    setBusy(true);
    try {
      const payload = await api<unknown>('/api/backup');
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `catatuang-backup-${todayISO()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Backup JSON berhasil diunduh');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal export backup.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (file: File) => {
    if (!window.confirm('Restore backup akan mengganti seluruh data kamu saat ini. Lanjutkan?')) {
      return;
    }
    setBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await api('/api/backup', {
        method: 'POST',
        body: JSON.stringify(parsed),
      });
      toast('Data berhasil dipulihkan dari backup');
      window.dispatchEvent(new CustomEvent('catatuang:refresh'));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'File backup tidak valid.', 'error');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleLogout = async () => {
    await logout();
    toast('Berhasil keluar');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[20px] font-semibold tracking-[-0.02em] md:text-[22px]">Pengaturan</h1>
        <p className="text-xs text-[var(--text-secondary)]">Akun, tampilan, dan cadangan data pribadi</p>
      </div>

      {/* Akun */}
      <section className="ledger-card divide-y divide-[var(--border-hairline)] overflow-hidden">
        <div className="px-5 py-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--text-muted)]">Akun</p>
          <p className="mt-1 text-sm font-semibold">{user?.name}</p>
          <p className="text-xs text-[var(--text-secondary)]">{user?.email}</p>
        </div>

        <Link
          to="/dompet"
          className="flex items-center justify-between px-5 py-3.5 text-sm font-medium hover:bg-[var(--bg-subtle)]/50 lg:hidden"
        >
          <span className="flex items-center gap-2.5">
            <Wallet className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
            Kelola Dompet & Kategori
          </span>
          <span className="text-xs text-[var(--text-muted)]">Buka</span>
        </Link>

        <div className="flex items-center justify-between px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            {theme === 'dark' ? (
              <Moon className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
            ) : (
              <Sun className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
            )}
            <div>
              <p className="text-sm font-medium">Tampilan</p>
              <p className="text-xs text-[var(--text-muted)]">
                Saat ini: {theme === 'dark' ? 'Mode Gelap' : 'Mode Terang'}
              </p>
            </div>
          </div>
          <button type="button" onClick={toggleTheme} className="btn-secondary !min-h-[36px] text-xs">
            Ganti Tema
          </button>
        </div>
      </section>

      {/* Backup & Restore */}
      <section className="ledger-card space-y-4 p-5">
        <div>
          <h2 className="text-sm font-semibold">Backup & Restore (JSON)</h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Simpan salinan seluruh dompet, kategori, transaksi, dan catatan hutang ke perangkatmu.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={handleExport} disabled={busy} className="btn-secondary text-xs">
            <Download className="h-4 w-4" strokeWidth={1.75} />
            Export Backup JSON
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="btn-secondary text-xs"
          >
            <Upload className="h-4 w-4" strokeWidth={1.75} />
            Import / Restore JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImportFile(file);
            }}
          />
        </div>
      </section>

      {/* Logout */}
      <section className="ledger-card p-5">
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-red-500/25 bg-red-500/5 px-4 text-xs font-semibold text-[var(--expense)] transition-colors hover:bg-red-500/10"
        >
          <LogOut className="h-4 w-4" strokeWidth={1.75} />
          Keluar dari akun
        </button>
      </section>
    </div>
  );
}
