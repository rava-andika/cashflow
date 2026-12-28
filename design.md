# DESIGN.md — Cashflow (Expense Tracker)

Panduan visual untuk aplikasi Cashflow. Tema gelap dengan palet **"biru senja"**:
tenang, tidak menyilaukan, aksen biru lembut — cocok dipakai lama di HP.

## 1. Palet Warna

Token didefinisikan di `src/index.css` (`@theme`) dan dipakai sebagai class Tailwind
(`bg-bg`, `bg-surface`, `bg-surface-2`, `border-line`, `text-muted`, `text-accent`, dst.).

| Token | Nilai | Kegunaan |
| --- | --- | --- |
| `bg` | `#121416` | Latar layar |
| `surface` | `#1b1e22` | Kartu / section |
| `surface-2` (raised) | `#252a30` | Elemen timbul di dalam kartu (input, toggle, chip) |
| `line` | `#2b3037` | Border & pemisah |
| `text` | `#eceef0` | Teks utama |
| `muted` | `#a3abb5` | Teks sekunder / label |
| `accent` | `#7fb2e5` | Biru senja — hanya elemen interaktif & grafik |
| `on-accent` | `#0e1a26` | Teks/gambar di atas aksen (tombol +, Simpan, menu aktif) |
| `success` | `#6cc48e` | Pemasukan, status aman |
| `warn` | `#e5a84b` | Peringatan anggaran ("Waspada", ≥80%) |
| `danger` | `#ee7b72` | Melebihi anggaran, aksi hapus |
| `alert-bg` | `#3a2622` | Latar kotak peringatan |

## 2. Aturan Pemakaian Warna

- **Aksen biru (`accent`) HANYA untuk hal yang bisa diketuk** — tombol `+`,
  tombol Simpan, item menu aktif — dan untuk **grafik**. Bukan untuk angka uang.
- **Angka uang memakai warna teks biasa** (`text` / putih), bukan aksen —
  supaya biru tetap berarti "interaktif".
- **Hijau / oranye / merah hanya untuk status**: pemasukan (hijau), anggaran
  waspada/limit (oranye), lewat anggaran & aksi hapus (merah).
- **Tanpa glow neon dan tanpa gradien dekoratif.** Tombol `+` memakai
  `shadow-lg` biasa; kartu "hari ini" polos tanpa blur aksen.
- **Warna ikon kategori** boleh beragam, tapi saturasinya diturunkan
  (lihat `COLOR_OPTIONS` di `src/utils/icons.tsx`) agar tidak bersaing dengan aksen.

## 3. Komponen

- **Kartu:** radius 16px (`rounded-2xl`), latar `surface`, border `1px line`, padding 20px.
- **Elemen timbul** (input, segmented control, toggle): radius 12px, latar `surface-2`.
- **Tombol utama:** `bg-accent text-on-accent`, bold, radius 12px, `shadow-md`
  (bukan glow), hover `brightness-105`.
- **Tombol sekunder:** border `line`, latar `surface-2`, hover `bg-line/60`.
- **Tombol destruktif:** `bg-danger/10 text-danger` dengan border `danger/30`.
- **Grafik mingguan:** AreaChart garis `#7FB2E5` + gradien transparan;
  **grafik bulanan:** BarChart batang `#7FB2E5` (pengeluaran harian = angka
  terpisah per hari, bukan aliran mulus). Grid `#2B3037`, tick `#A3ABB5`.
- **Bar kategori di BudgetPage:** hanya ditampilkan untuk kategori yang punya
  batas — bar selalu berarti "pemakaian batas", warna: kategori → oranye (≥80%) → merah (lewat).
- **Kotak peringatan anggaran:** "Waspada" (≥80%) oranye `warn`; "Melebihi" merah
  (`alert-bg` + `danger`).

## 4. Tipografi

- **Judul:** Inter Semi Bold, 20–24px, `tracking-tight`.
- **Angka uang:** JetBrains Mono Bold, 32px (kartu utama), `tabular-nums`.
- **Tubuh:** Inter Regular, 13–15px.
- **Label kecil:** 11px, uppercase, `tracking-widest`, `text-muted`.

## 5. Layout

- Mobile-first, maks lebar konten ± `max-w-md`; bottom navigation 4 menu +
  tombol `+` menonjol di tengah (tanpa glow, ring warna `bg`).
- Spasi kelipatan 4/8px; kartu ditumpuk vertikal (`space-y-4`).
- Sheet (input cepat / edit) muncul dari bawah, radius atas 24px, backdrop `bg-black/70`.
