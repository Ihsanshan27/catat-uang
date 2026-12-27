import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Download, Eye, EyeOff, LogOut, Moon, Sun, Trash2, Upload, Wallet } from 'lucide-react';
import { api } from '../lib/api';
import { todayISO } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/Modal';
import type { User } from '../types';

export function SettingsPage() {
  const { user, setUser, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  // Profile form state
  const [name, setName] = useState(user?.name ?? '');
  const [savingName, setSavingName] = useState(false);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Reset all data modal state
  const [resetOpen, setResetOpen] = useState(false);
  const [resetConfirm, setResetConfirm] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetting, setResetting] = useState(false);

  const handleResetData = async (e: FormEvent) => {
    e.preventDefault();
    if (resetConfirm.trim().toUpperCase() !== 'HAPUS') {
      toast('Ketik HAPUS untuk konfirmasi.', 'error');
      return;
    }
    setResetting(true);
    try {
      await api('/api/account/reset', {
        method: 'POST',
        body: JSON.stringify({ confirm: resetConfirm.trim(), password: resetPassword }),
      });
      setResetOpen(false);
      setResetConfirm('');
      setResetPassword('');
      toast('Semua data berhasil direset ke kondisi awal');
      window.dispatchEvent(new CustomEvent('catatuang:refresh'));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal mereset data.', 'error');
    } finally {
      setResetting(false);
    }
  };

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast('Nama tidak boleh kosong.', 'error');
      return;
    }
    setSavingName(true);
    try {
      const res = await api<{ user: User }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name: trimmed }),
      });
      setUser(res.user);
      toast('Nama profil diperbarui');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal memperbarui nama.', 'error');
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast('Password baru minimal 8 karakter.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast('Konfirmasi password baru tidak cocok.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await api('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast('Password berhasil diperbarui');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal mengganti password.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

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
        <p className="text-xs text-(--text-secondary)">Akun, keamanan, tampilan, dan cadangan data pribadi</p>
      </div>

      {/* Akun & Edit Nama */}
      <section className="ledger-card divide-y divide-(--border-hairline) overflow-hidden">
        <form onSubmit={handleSaveName} className="space-y-3 p-5">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-(--text-muted)">Profil Akun</p>
            <p className="mt-0.5 text-xs text-(--text-secondary)">{user?.email}</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="profile-name" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                Nama Panggilan
              </label>
              <input
                id="profile-name"
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="ledger-input"
              />
            </div>
            <button
              type="submit"
              disabled={savingName || !name.trim() || name.trim() === user?.name}
              className="btn-primary text-xs sm:min-w-28"
            >
              {savingName ? 'Menyimpan...' : 'Simpan Nama'}
            </button>
          </div>
        </form>

        <Link
          to="/dompet"
          className="flex items-center justify-between px-5 py-3.5 text-sm font-medium hover:bg-(--bg-subtle)/50 lg:hidden"
        >
          <span className="flex items-center gap-2.5">
            <Wallet className="h-4 w-4 text-(--text-secondary)" strokeWidth={1.75} />
            Kelola Dompet & Kategori
          </span>
          <span className="text-xs text-(--text-muted)">Buka</span>
        </Link>

        <div className="flex items-center justify-between px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            {theme === 'dark' ? (
              <Moon className="h-4 w-4 text-(--text-secondary)" strokeWidth={1.75} />
            ) : (
              <Sun className="h-4 w-4 text-(--text-secondary)" strokeWidth={1.75} />
            )}
            <div>
              <p className="text-sm font-medium">Tampilan</p>
              <p className="text-xs text-(--text-muted)">
                Saat ini: {theme === 'dark' ? 'Mode Gelap' : 'Mode Terang'}
              </p>
            </div>
          </div>
          <button type="button" onClick={toggleTheme} className="btn-secondary min-h-9! text-xs">
            Ganti Tema
          </button>
        </div>
      </section>

      {/* Ganti Password */}
      <section className="ledger-card space-y-4 p-5">
        <div>
          <h2 className="text-sm font-semibold">Ganti Password</h2>
          <p className="mt-0.5 text-xs text-(--text-secondary)">
            Gunakan password minimal 8 karakter untuk menjaga keamanan akunmu.
          </p>
        </div>
        <form onSubmit={handleChangePassword} className="space-y-3">
          <div>
            <label htmlFor="pw-current" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
              Password Lama
            </label>
            <div className="relative">
              <input
                id="pw-current"
                type={showCurrent ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Masukkan password saat ini"
                className="ledger-input pr-11"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                aria-label={showCurrent ? 'Sembunyikan password lama' : 'Lihat password lama'}
                className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-(--text-muted) hover:bg-(--bg-subtle) hover:text-(--text-primary)"
              >
                {showCurrent ? <EyeOff className="h-4 w-4" strokeWidth={1.75} /> : <Eye className="h-4 w-4" strokeWidth={1.75} />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pw-new" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                Password Baru
              </label>
              <div className="relative">
                <input
                  id="pw-new"
                  type={showNew ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="ledger-input pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? 'Sembunyikan password baru' : 'Lihat password baru'}
                  className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-(--text-muted) hover:bg-(--bg-subtle) hover:text-(--text-primary)"
                >
                  {showNew ? <EyeOff className="h-4 w-4" strokeWidth={1.75} /> : <Eye className="h-4 w-4" strokeWidth={1.75} />}
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="pw-confirm" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                Konfirmasi Password Baru
              </label>
              <input
                id="pw-confirm"
                type={showNew ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi password baru"
                className="ledger-input"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}
              className="btn-secondary text-xs"
            >
              {savingPassword ? 'Menyimpan...' : 'Perbarui Password'}
            </button>
          </div>
        </form>
      </section>

      {/* Backup & Restore */}
      <section className="ledger-card space-y-4 p-5">
        <div>
          <h2 className="text-sm font-semibold">Backup & Restore (JSON)</h2>
          <p className="mt-1 text-xs text-(--text-secondary)">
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

      {/* Logout & Danger Zone */}
      <section className="ledger-card flex flex-wrap items-center justify-between gap-3 p-5">
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-(--border-hairline) bg-(--bg-surface) px-4 text-xs font-semibold text-(--text-primary) transition-colors hover:bg-(--bg-subtle)"
        >
          <LogOut className="h-4 w-4" strokeWidth={1.75} />
          Keluar dari akun
        </button>

        <button
          type="button"
          onClick={() => {
            setResetConfirm('');
            setResetPassword('');
            setResetOpen(true);
          }}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-red-500/25 bg-red-500/5 px-4 text-xs font-semibold text-(--expense) transition-colors hover:bg-red-500/10"
        >
          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
          Hapus Semua Data
        </button>
      </section>

      <Modal open={resetOpen} onClose={() => setResetOpen(false)} title="Hapus Semua Data Keuangan">
        <form onSubmit={handleResetData} className="space-y-4">
          <div className="rounded-lg border border-red-500/25 bg-red-500/5 p-3 text-xs text-(--expense)">
            Tindakan ini akan menghapus seluruh transaksi, dompet, kategori, hutang/piutang, anggaran, dan template
            berulang lalu mengembalikan dompet & kategori default. Disarankan export backup JSON terlebih dahulu.
          </div>
          <div>
            <label htmlFor="reset-confirm" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
              Ketik <strong>HAPUS</strong> untuk konfirmasi
            </label>
            <input
              id="reset-confirm"
              type="text"
              required
              autoFocus
              value={resetConfirm}
              onChange={(e) => setResetConfirm(e.target.value)}
              placeholder="HAPUS"
              className="ledger-input"
            />
          </div>
          <div>
            <label htmlFor="reset-password" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
              Verifikasi Password Akun
            </label>
            <input
              id="reset-password"
              type="password"
              required
              value={resetPassword}
              onChange={(e) => setResetPassword(e.target.value)}
              placeholder="Masukkan password saat ini"
              className="ledger-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setResetOpen(false)} className="btn-secondary">
              Batal
            </button>
            <button
              type="submit"
              disabled={resetting || resetConfirm.trim().toUpperCase() !== 'HAPUS' || !resetPassword}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-(--expense) px-4 text-xs font-semibold text-white transition-opacity disabled:opacity-50"
            >
              {resetting ? 'Menghapus...' : 'Hapus Permanen'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
