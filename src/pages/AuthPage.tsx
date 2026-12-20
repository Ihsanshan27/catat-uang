import { useState, type FormEvent } from 'react';
import { Wallet } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { User } from '../types';

export function AuthPage() {
  const { setUser, allowRegistration } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4 py-10">
      <div className="w-full max-w-[380px]">
        <div className="mb-6 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-fg)]">
            <Wallet className="h-[18px] w-[18px]" strokeWidth={2} />
          </div>
          <div>
            <h1 className="text-[17px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              CatatUang
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">Buku kas & hutang pribadi</p>
          </div>
        </div>

        <div className="ledger-card p-6">
          <h2 className="text-base font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
            {mode === 'login' ? 'Masuk ke akun' : 'Buat akun baru'}
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {mode === 'login'
              ? 'Gunakan email dan password yang terdaftar.'
              : 'Data keuangan disimpan di database pribadi Cloudflare D1.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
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
              <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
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
              <label htmlFor="auth-password" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                minLength={mode === 'register' ? 8 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Minimal 8 karakter' : 'Masukkan password'}
                className="ledger-input"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-red-500/25 bg-red-500/5 px-3 py-2 text-xs font-medium text-[var(--expense)]">
                {error}
              </div>
            )}

            <button type="submit" disabled={submitting} className="btn-primary mt-1 w-full">
              {submitting ? 'Memproses...' : mode === 'login' ? 'Masuk' : 'Daftar'}
            </button>
          </form>

          {allowRegistration && (
            <div className="mt-4 border-t border-[var(--border-hairline)] pt-4 text-center text-xs text-[var(--text-secondary)]">
              {mode === 'login' ? (
                <>
                  Belum punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError('');
                    }}
                    className="font-semibold text-[var(--accent)] hover:underline"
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
                    className="font-semibold text-[var(--accent)] hover:underline"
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
