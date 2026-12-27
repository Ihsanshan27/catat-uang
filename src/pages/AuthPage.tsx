import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Wallet } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { LottieIcon } from '../components/LottieIcon';
import type { User } from '../types';

export function AuthPage() {
  const { setUser, allowRegistration } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload = mode === 'login' ? { email, password } : { name, email, password };
      const res = await api<{ user: User }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setUser(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses permintaan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-(--bg-canvas) px-4 py-10">
      <div className="w-full max-w-[380px]">
        <div className="mb-6 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-(--accent) text-(--accent-fg)">
              <Wallet className="h-[18px] w-[18px]" strokeWidth={2} />
            </div>
            <div>
              <h1 className="text-[17px] font-semibold tracking-[-0.02em] text-(--text-primary)">
                CatatUang
              </h1>
              <p className="text-xs text-(--text-secondary)">Buku kas & hutang pribadi</p>
            </div>
          </div>
          <LottieIcon preset="empty" size={52} />
        </div>

        <div className="ledger-card p-6">
          <h2 className="text-base font-semibold tracking-[-0.01em] text-(--text-primary)">
            {mode === 'login' ? 'Masuk ke akun' : 'Buat akun baru'}
          </h2>
          <p className="mt-1 text-xs text-(--text-secondary)">
            {mode === 'login'
              ? 'Gunakan email dan password yang terdaftar.'
              : 'Data keuangan disimpan di database pribadi Cloudflare D1.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                  Nama
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama panggilan"
                  className="ledger-input"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="ledger-input"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="mb-1.5 block text-xs font-medium text-(--text-secondary)">
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={mode === 'register' ? 8 : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimal 8 karakter' : 'Masukkan password'}
                  className="ledger-input pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                  aria-pressed={showPassword}
                  className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-(--text-muted) transition-colors hover:bg-(--bg-subtle) hover:text-(--text-primary)"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-red-500/25 bg-red-500/5 px-3 py-2 text-xs font-medium text-(--expense)">
                {error}
              </div>
            )}

            <button type="submit" disabled={submitting} className="btn-primary mt-1 w-full">
              {submitting ? 'Memproses...' : mode === 'login' ? 'Masuk' : 'Daftar'}
            </button>
          </form>

          {allowRegistration && (
            <div className="mt-4 border-t border-(--border-hairline) pt-4 text-center text-xs text-(--text-secondary)">
              {mode === 'login' ? (
                <>
                  Belum punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError('');
                    }}
                    className="font-semibold text-(--accent) hover:underline"
                  >
                    Daftar
                  </button>
                </>
              ) : (
                <>
                  Sudah punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                    }}
                    className="font-semibold text-(--accent) hover:underline"
                  >
                    Masuk
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
