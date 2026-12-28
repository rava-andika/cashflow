# 💸 Cashflow — Expense Tracker

Aplikasi pencatat pengeluaran pribadi yang mengutamakan kecepatan input (*frictionless entry*). Cukup ketik `25k makan siang`, transaksi langsung tercatat — lengkap dengan kategori, tanggal, dan grafik pengeluaran.

Dibangun sebagai **Web App (React + TypeScript)** yang mobile-first, lalu dibungkus **Capacitor** agar bisa dijalankan sebagai aplikasi **Android native** dari codebase yang sama. Seluruh data tersimpan **offline di perangkat** menggunakan SQLite (sql.js/WebAssembly) tanpa backend.

## ✨ Fitur

- **Input cepat natural** — ketik `25000 Nasi goreng`, `25k makan`, `1,5jt gaji`, atau `kemarin 20k bensin`. Nominal, kategori, dan tanggal dikenali otomatis.
- **Chip kategori 1 ketuk** — pilih kategori favorit lalu masukkan nominal (atau sebaliknya).
- **Dashboard** — ringkasan hari ini & bulan ini, perbandingan dengan periode sebelumnya, sisa anggaran, grafik 7 hari, kategori teratas, dan transaksi terbaru.
- **Laporan & statistik** — grafik area mingguan, grafik batang bulanan, rincian per kategori, riwayat lengkap dengan pencarian dan filter.
- **Anggaran** — budget bulanan dengan carry-over otomatis, anggaran per kategori, status Aman / Waspada (≥80%) / Melebihi, plus kotak peringatan.
- **Transaksi berulang** — kos, listrik, langganan, gaji tercatat otomatis tiap bulan; mendukung opsi **akhir bulan** untuk tanggal 29–31.
- **Edit & Undo** — ubah transaksi lewat bottom sheet, batalkan aksi lewat toast.
- **Ekspor / Impor & cadangan** — unduh cadangan `.sqlite`, impor kembali, cadangan otomatis sebelum aksi destruktif, dan muat data contoh.
- **Siap Android** — ekspor file memakai share sheet native (`@capacitor/filesystem` + `@capacitor/share`); tetap berjalan penuh di browser.
- **Tema gelap "biru senja"** — nyaman dipakai lama di layar HP (lihat [`design.md`](design.md)).

## 🧱 Teknologi

| Bagian | Teknologi |
| --- | --- |
| Frontend | React 19, TypeScript, Vite |
| Styling | Tailwind CSS v4, Lucide Icons |
| State | Zustand |
| Database | SQLite via sql.js (WASM), dipersist ke IndexedDB |
| Grafik | Recharts |
| Android | Capacitor 9 (`android/`) |
| Testing | Vitest |

Arsitektur database terisolasi di lapisan repository (`src/db/repo.ts`), sehingga engine SQLite bisa diganti (mis. `@capacitor-community/sqlite`) tanpa mengubah logika bisnis.

## 🚀 Menjalankan

Prasyarat: **Node.js 20+** (dan JDK + Android Studio hanya jika ingin build Android).

```bash
# Install dependensi
npm install

# Jalankan di browser (http://localhost:5173)
npm run dev

# Jalankan unit test
npm run test

# Build produksi web → dist/
npm run build
```

### Menjalankan di Android

```bash
npm run cap:sync   # build web lalu salin aset ke project Android
npm run cap:open   # buka project Android di Android Studio
```

## 📁 Struktur Proyek

```
cashflow/
├── android/                 # Project native Android (Capacitor)
├── public/                  # Aset statis (favicon)
├── src/
│   ├── components/
│   │   ├── budget/          # Halaman Anggaran
│   │   ├── charts/          # Grafik mingguan (Area) & bulanan (Bar)
│   │   ├── common/          # ConfirmDialog, Toast
│   │   ├── dashboard/       # HomePage, SummaryCards, ChartPanel, CategoryPanel
│   │   ├── layout/          # TopBar, BottomNav (FAB + di tengah)
│   │   ├── reports/         # Laporan + Riwayat lengkap
│   │   ├── settings/        # Kategori, transaksi berulang, ekspor/impor, cadangan
│   │   └── transaction/     # QuickAddSheet, EditTransactionSheet, TransactionRow
│   ├── db/                  # database.ts, schema.sql, repo.ts, seed.ts
│   ├── store/               # Zustand store
│   ├── types/               # Interfaces TypeScript
│   ├── utils/               # parser, rollover (+unit test), date, format, icons, id
│   ├── App.tsx
│   └── main.tsx
├── capacitor.config.ts
├── design.md                # Panduan visual
├── project.md               # Spesifikasi & roadmap
└── package.json
```

## 📖 Dokumentasi

- [`project.md`](project.md) — spesifikasi lengkap, skema database, roadmap, dan status implementasi.
- [`design.md`](design.md) — palet warna, tipografi, dan panduan komponen UI.

## 📄 Lisensi

Belum ada lisensi. Hubungi pemilik repositori sebelum menggunakan atau mendistribusikan kode ini.
