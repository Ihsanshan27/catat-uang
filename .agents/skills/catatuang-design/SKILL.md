---
name: catatuang-design
description: >-
  Enforces the "Quiet Ledger" visual design system for CatatUang — a calm,
  high-contrast, anti-AI-slop personal finance and debt tracker UI. Activate
  this skill whenever designing, creating, editing, or reviewing frontend pages,
  components, Tailwind styles, charts, icons, or responsive layouts in this
  project.
---

# CatatUang Design System — "Quiet Ledger"

Filosofi desain aplikasi ini adalah **Quiet Ledger** (buku kas modern yang tenang, rapi, dan terpercaya) — terinspirasi dari *Wise*, *Mercury*, dan *Linear*. Prioritas utama: **kejelasan angka Rupiah, hierarki visual yang tegas, ruang bernapas lega, dan nol gimmik visual**.

---

## 1. Anti-AI-Slop Rules (Wajib Dipatuhi)

Hal-hal berikut **DILARANG** muncul di codebase UI:

- **Dilarang memakai gradient warna-warni** (terutama ungu/indigo/biru/pink/cyan) pada tombol, background, card, maupun teks.
- **Dilarang memakai glassmorphism berlebihan** (`backdrop-blur` berlapis) atau efek *glow* / neon shadow.
- **Dilarang memakai emoji sebagai ikon UI** (contoh: 💰, 💸, 🔥). Selalu gunakan `lucide-react` dengan `strokeWidth={1.75}`.
- **Dilarang memakai "box soup"** (card berborder di dalam card berborder di dalam card). Di dalam satu card, pisahkan item dengan `divide-y`, spacing, atau perubahan background tipis — bukan border bertumpuk.
- **Dilarang memberi warna pelangi pada KPI cards**. Kartu ringkasan tetap netral; warna semantik hanya muncul pada angka, ikon kecil, atau badge status.
- **Dilarang memakai shadow tebal** pada card biasa. Gunakan hairline border `1px`. Shadow hanya dipakai untuk element mengambang (modal, popover, toast, bottom sheet).
- **Dilarang menaruh teks fluff marketing atau ikon sparkle** di dalam aplikasi yang sudah login. Copy harus singkat, fungsional, dan berbahasa Indonesia natural.

---

## 2. Color Tokens (Light & Dark Mode)

Gunakan CSS variables di `src/index.css` sehingga semua komponen otomatis konsisten di Light Mode dan Dark Mode:

| Token | Light Mode | Dark Mode | Kegunaan |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#F7F7F5` | `#0E0F0E` | Latar belakang utama halaman |
| `--bg-surface` | `#FFFFFF` | `#161715` | Card, sidebar, modal, input |
| `--bg-subtle` | `#EFEFEA` | `#1E201D` | Hover row, tab aktif, chip netral |
| `--border-hairline` | `#E5E5E0` | `#262824` | Garis pemisah & border card |
| `--text-primary` | `#141413` | `#F2F2EE` | Judul, saldo utama, teks utama |
| `--text-secondary` | `#5E5E58` | `#A3A39C` | Label, deskripsi sekunder |
| `--text-muted` | `#8C8C84` | `#6E6E67` | Timestamp, placeholder, caption |
| `--accent` | `#14532D` | `#4ADE80` | **Forest Pine** — tombol utama, link aktif, focus ring |
| `--accent-hover` | `#166534` | `#22C55E` | Hover tombol utama |
| `--accent-fg` | `#FFFFFF` | `#0E0F0E` | Teks di atas `--accent` |

### Warna Semantik Keuangan (Hemat & Konsisten)
- **Pemasukan / Lunas / Positif:** `#15803D` (dark: `#4ADE80`) — bg badge `bg-emerald-500/10`
- **Pengeluaran / Hutang / Overdue:** `#B91C1C` (dark: `#F87171`) — bg badge `bg-red-500/10`
- **Cicilan / Jatuh Tempo Dekat:** `#B45309` (dark: `#FBBF24`) — bg badge `bg-amber-500/10`
- **Transfer / Netral:** `#475569` (dark: `#94A3B8`) — bg badge `bg-slate-500/10`

---

## 3. Tipografi & Format Angka

- **Font Utama:** `Plus Jakarta Sans` (weight `400`, `500`, `600`, `700`) — sangat bersih untuk Bahasa Indonesia.
- **Angka Wajib `tabular-nums`:** Setiap nominal uang, tanggal angka, persentase, dan saldo wajib memakai class `tabular-nums` agar digit sejajar lurus secara vertikal seperti buku kas asli.
- **Skala Tipografi:**
  - Hero Saldo (Dashboard): `text-[30px] md:text-[36px] font-semibold tracking-[-0.03em] leading-none tabular-nums`
  - Judul Halaman: `text-[20px] md:text-[22px] font-semibold tracking-[-0.02em]`
  - Judul Section / Card: `text-[14px] font-semibold`
  - Body / Item Transaksi: `text-[14px] font-medium`
  - Label / Caption: `text-[12px] font-medium text-[var(--text-secondary)]`
  - Eyebrow / KPI Label: `text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--text-muted)]`
- **Format Rupiah:** Selalu gunakan helper `formatRupiah()` → `Rp 150.000`, pengeluaran `-Rp 25.000`, pemasukan `+Rp 500.000`. Jangan menampilkan `,00` kecuali diminta.

---

## 4. Layout, Spacing & Radius

- **Radius:**
  - Card & container: `rounded-xl` (12px)
  - Button, input, select: `rounded-lg` (8px)
  - Badge status: `rounded-md` (6px) atau `rounded-full` khusus pill kecil
  - Modal / bottom sheet: `rounded-2xl` (16px)
- **Border:** `border border-[var(--border-hairline)]` — tidak pernah memakai border tebal kecuali active indicator.
- **Container Maksimal:** `max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8 py-5 md:py-7`.
- **Navigasi Desktop (`lg:`):** Sidebar kiri tetap lebar `232px`, background `--bg-surface`, border kanan hairline.
- **Navigasi Mobile (`< lg`):** Sticky top bar sederhana (judul halaman + tombol aksi/theme) dan bottom bar tetap dengan 4 menu utama + 1 tombol tengah **Catat (+)** berwarna `--accent`. Beri `pb-24 lg:pb-8` agar konten tidak tertutup bottom bar.

---

## 5. Pola Komponen & Data Visualization

### Transaksi & Ledger List
- Kelompokkan transaksi per tanggal dengan header tanggal yang tenang (`Hari ini`, `Kemarin`, atau `18 Des 2026`).
- Satu baris transaksi: `[ikon kategori 36x36 subtle]` | `[judul + meta dompet/kategori]` | `[nominal rata kanan tabular-nums]`.
- Tidak perlu membungkus setiap transaksi dalam card sendiri; gunakan satu container card dengan `divide-y divide-[var(--border-hairline)]`.

### Hutang & Piutang Card
- Pisahkan jelas dengan tab **Hutang Saya** dan **Piutang**.
- Tampilkan: nama orang, sisa tagihan (besar, `tabular-nums`), progress bar tipis (`h-1.5 rounded-full`) warna netral/accent, badge status (`Belum Lunas`, `Cicilan`, `Lunas`, `Jatuh Tempo`), dan tombol aksi langsung **Bayar Cicilan** / **Terima Bayar**.

### Grafik (Recharts)
- Hanya horizontal hairline gridline (`stroke="var(--border-hairline)"`, `vertical={false}`).
- Bar chart arus kas: **Pemasukan** (`#15803D` / `#4ADE80`) vs **Pengeluaran** (`#B91C1C` / `#F87171`), `radius={[4, 4, 0, 0]}`, `maxBarSize={28}`.
- Custom tooltip datar (`--bg-surface`, border hairline, `shadow-md`, `tabular-nums`).

### Form, Modal & Interaksi
- Touch target minimal `44px` (`min-h-[44px]`) di mobile.
- Input uang menampilkan prefix `Rp` tetap dan otomatis memformat ribuan saat mengetik.
- Setiap tombol submit punya loading state (`disabled` + spinner halus) untuk mencegah double submit.
- Focus ring tegas dan konsisten: `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40`.

---

## 6. Required UI States

Setiap halaman atau widget data wajib memiliki 3 state berikut:
1. **Loading:** Skeleton datar (`bg-[var(--bg-subtle)] animate-pulse rounded-md`) dengan ukuran mendekati konten asli (hindari spinner besar di tengah halaman kosong).
2. **Empty State:** Satu ikon `lucide-react` tenang, 1 kalimat singkat yang jelas, dan 1 tombol CTA (contoh: *"Belum ada transaksi bulan ini"* + `[Catat Transaksi]`).
3. **Error State:** Pesan ringkas dalam kotak subtle merah tipis + tombol `Coba lagi`.

---

## 7. Checklist Verifikasi Desain

Sebelum menyatakan sebuah halaman/komponen selesai:
- [ ] Tidak ada gradient, glow, glassmorphism spam, atau emoji sebagai ikon.
- [ ] Semua angka uang/saldo/tanggal memakai `tabular-nums` dan `formatRupiah()`.
- [ ] Light mode & Dark mode sama-sama terbaca jelas dengan kontras tinggi.
- [ ] Tidak ada nested bordered card berlebihan (box soup).
- [ ] Nyaman dipakai di layar HP (`375px`) maupun desktop (`1280px+`).
- [ ] Loading, empty, dan error state sudah ditangani.
