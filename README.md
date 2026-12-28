<div align="center">
  <img src="public/favicon.svg" alt="Cashflow" width="96" height="96">

  <h1>Cashflow</h1>
  <p><strong>Pencatat pengeluaran offline-first dengan input teks natural</strong></p>

  <p align="center">
    <img src="https://img.shields.io/badge/Platform-Web_%7C_Android-blue?style=flat-square" alt="Platform">
    <img src="https://img.shields.io/badge/Storage-SQLite_WASM_%2B_IndexedDB-003B57?style=flat-square&logo=sqlite&logoColor=white" alt="Storage">
    <img src="https://img.shields.io/badge/Tests-24_Passing-success?style=flat-square" alt="Tests">
  </p>

  <p align="center">
    Aplikasi pencatat arus kas pribadi untuk web dan Android tanpa server eksternal. Ketik transaksi seperti <code>25k makan siang</code> atau <code>kemarin 20k bensin</code> untuk memetakan nominal, kategori, dan tanggal langsung ke SQLite lokal.
  </p>
</div>

## Tech Stack

![React](https://img.shields.io/badge/react-%2320232a.svg?style=for-the-badge&logo=react&logoColor=%2361DAFB)
![TypeScript](https://img.shields.io/badge/typescript-%23007ACC.svg?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/vite-%23646CFF.svg?style=for-the-badge&logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/tailwindcss-%2338B2AC.svg?style=for-the-badge&logo=tailwind-css&logoColor=white)

| Lapisan | Teknologi |
| --- | --- |
| UI & Routing | React 19, TypeScript, Tailwind CSS v4, Lucide Icons |
| State | Zustand (`src/store/useCashflowStore.ts`) |
| Database | SQLite via `sql.js` (WASM), snapshot disimpan ke IndexedDB |
| Grafik | Recharts (area chart mingguan & bar chart bulanan) |
| Native Android | Capacitor 9 (`@capacitor/android`, `@capacitor/filesystem`, `@capacitor/share`) |
| Pengujian | Vitest |

## Fitur

- **Input teks natural**: Mengenali format nominal (`25000`, `25k`, `1,5jt`), kata kunci kategori, jenis transaksi (pengeluaran/pemasukan), serta tanggal relatif (`kemarin`, `2 hari lalu`).
- **Chip kategori cepat**: Pilih kategori dalam satu ketukan lalu masukkan nominal, atau gunakan parser teks.
- **Dashboard**: Ringkasan pengeluaran hari ini dan bulan berjalan, perbandingan periode sebelumnya, sisa anggaran, tren 7 hari, kategori terbesar, dan transaksi terbaru.
- **Laporan & riwayat**: Grafik area mingguan, grafik batang bulanan, rincian per kategori, serta pencarian dan filter riwayat transaksi.
- **Anggaran**: Batas anggaran bulanan dengan carry-over otomatis, anggaran per kategori, dan indikator status (Aman, Waspada >= 80%, Melebihi).
- **Transaksi berulang**: Pencatatan otomatis bulanan untuk tagihan atau gaji rutin, termasuk opsi akhir bulan untuk tanggal 29-31.
- **Edit, Undo, & Cadangan**: Ubah transaksi lewat bottom sheet, batalkan aksi lewat toast, serta ekspor/impor file `.sqlite` (mendukung share sheet native di Android dan cadangan otomatis sebelum impor).

## Arsitektur Data

Seluruh data tersimpan secara lokal di perangkat tanpa backend. Engine `sql.js` (SQLite WebAssembly) menjalankan query SQL relasional di browser maupun WebView Android, lalu menyimpan snapshot database ke IndexedDB (`cashflow-store`). Semua query SQL diisolasi di `src/db/repo.ts` sehingga lapisan engine di `src/db/database.ts` dapat diganti ke SQLite native tanpa mengubah logika bisnis atau komponen UI.

## Menjalankan Proyek

Prasyarat: **Node.js 20+**. Untuk build Android diperlukan **JDK** dan **Android Studio**.

```bash
# Install dependensi
npm install

# Jalankan server pengembangan (http://localhost:5173)
npm run dev

# Jalankan unit test
npm run test

# Type-check dan build produksi ke dist/
npm run build
```

Untuk menjalankan di Android:

```bash
# Build web dan sinkronisasi aset ke proyek Android
npm run cap:sync

# Buka proyek Android di Android Studio
npm run cap:open
```

## Struktur Proyek

| Path | Peran |
| --- | --- |
| `src/components/` | Komponen UI per fitur (`budget`, `charts`, `common`, `dashboard`, `layout`, `reports`, `settings`, `transaction`) |
| `src/db/` | Inisialisasi SQLite/IndexedDB (`database.ts`), skema (`schema.sql`), repository query (`repo.ts`), dan data contoh (`seed.ts`) |
| `src/store/` | Store Zustand untuk state aplikasi dan sinkronisasi UI |
| `src/utils/` | Parser input cepat (`parser.ts`), logika carry-over anggaran (`rollover.ts`), format angka/tanggal, ikon, dan unit test |
| `src/types/` | Definisi interface TypeScript |
| `android/` | Proyek native Android hasil generate Capacitor |
| `public/` | Aset statis (`favicon.svg`) |
| `project.md` | Spesifikasi fungsional, skema SQL, dan roadmap |
| `design.md` | Panduan palet warna, tipografi, dan komponen UI |

## Dokumentasi Terkait

- [Spesifikasi Proyek](project.md)
- [Panduan Desain](design.md)

## Lisensi

Repositori ini bersifat privat (`"private": true` di `package.json`) dan belum memiliki lisensi publik. Hubungi pemilik repositori sebelum menggunakan atau mendistribusikan ulang kode ini.
