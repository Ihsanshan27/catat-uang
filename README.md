# CatatUang — Buku Kas & Hutang Pribadi

Aplikasi web **simple, mobile-first, dan anti-AI-slop** untuk mencatat keuangan harian (pemasukan, pengeluaran, transfer antar dompet) dan mengelola hutang/piutang (dengan cicilan & tanggal jatuh tempo).

Dibangun dengan:
- **Frontend:** React + TypeScript + Vite + Tailwind CSS v4 + Recharts + Lucide Icons
- **Backend:** Cloudflare Pages Functions (`functions/api/*`)
- **Database Pribadi:** Cloudflare D1 (SQLite di akun Cloudflare kamu sendiri)
- **Auth:** Email + Password (`PBKDF2-SHA256` Web Crypto API + `HttpOnly` session cookie di D1)

## Jalankan Lokal (Development)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Salin konfigurasi Wrangler:
   ```bash
   cp wrangler.example.toml wrangler.toml
   ```
   *(Di PowerShell: `Copy-Item wrangler.example.toml wrangler.toml`)*
   Untuk mencoba daftar akun di lokal, ubah sementara `ALLOW_REGISTRATION = "true"` di `wrangler.toml`.
3. Terapkan migrasi database D1 lokal:
   ```bash
   npm run db:migrate:local
   ```
4. Build frontend & jalankan Cloudflare Pages + D1 lokal:
   ```bash
   npm run build
   npm run cf:dev
   ```
   Buka `http://localhost:8788` di browser.

## Deploy ke Cloudflare Pages + D1 (via GitHub)

1. Pastikan file sensitif (`wrangler.toml`, `.env`, `.wrangler/`, backup JSON/CSV) **tidak ikut ter-commit** — semua sudah terdaftar di `.gitignore`.
2. Push repository ke GitHub.
3. Buat database D1 pribadi:
   ```bash
   npx wrangler login
   npx wrangler d1 create catatuang-db
   ```
   Salin `database_id` ke `wrangler.toml` (lokal saja, tidak di-push), lalu jalankan migrasi sekali:
   ```bash
   npm run db:migrate:remote
   ```
4. Di **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**, pilih repo kamu dengan build settings:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
5. Di **Settings**:
   - **Functions → D1 database bindings:** `DB` → `catatuang-db`
   - **Environment variables → Production:** set `ALLOW_REGISTRATION` = `true` sementara, deploy/retry, lalu daftar akun pribadimu.
   - Setelah akun terdaftar, **segera ubah `ALLOW_REGISTRATION` menjadi `false`** (atau hapus variable tersebut karena default-nya tertutup) lalu Retry deployment.

## Catatan Keamanan
- Tidak ada kredensial, API key, maupun `database_id` asli yang disimpan di repository.
- Password di-hash dengan `PBKDF2-SHA256` (100.000 iterasi + salt acak 16 byte).
- Session token disimpan dalam bentuk hash `SHA-256` di D1 dan dikirim via cookie `HttpOnly; SameSite=Lax; Secure`.
- Semua query D1 memakai prepared statements (`.bind(...)`) dan filter `user_id`.
- Registrasi akun baru **tertutup secara default** kecuali `ALLOW_REGISTRATION = "true"`.
- Dilengkapi security headers via `public/_headers` (CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`).
