# Project Specification: Cashflow (Expense Tracker)

## 1. Ringkasan Proyek
**Cashflow** adalah aplikasi pencatat pengeluaran (*expense tracker*) yang fokus pada kemudahan dan kecepatan input transaksi (*frictionless entry*). 

Strategi pengembangan:
- **Fase 1 (Web First):** Dikembangkan berbasis Web (SPA) yang responsif dan mobile-first.
- **Fase 2 (Android Native Deployment):** Dibungkus menggunakan **Capacitor** sehingga codebase web (React + TypeScript) langsung dapat di-compile menjadi aplikasi Android native (APK/AAB) tanpa perlu menulis ulang UI ke Kotlin/Java.
- **Database (SQL):** Menggunakan basis data relasional/SQL. Implementasi saat ini memakai **sql.js (SQLite WebAssembly)** yang snapshot-nya dipersist ke **IndexedDB** — berjalan sama di browser maupun WebView Android (Capacitor), tanpa backend. Bila kelak butuh engine SQLite native, cukup ganti lapisan `src/db/database.ts` ke `@capacitor-community/sqlite`; query di `repo.ts` tetap.

---

## 2. Fitur Utama & Kebutuhan Fungsional

### A. Quick & Smart Transaction Entry (Tombol + Besar)
1. **Prominent Floating Action Button (+):**
   - Tombol "+" berukuran lebih besar berada di posisi tengah bottom navigation bar.
2. **Dual-Mode Input:**
   - **Text Format Input (Natural/Regex Parsing):**
     Contoh format: `25000 Makan siang` atau `15k bensin` atau `makan 20000`. Sistem otomatis membaca nominal, kategori/deskripsi, dan tanggal.
   - **Button / Chip Picker:**
     Pilihan cepat kategori (Makanan, Transport, Belanja, Tagihan, Hiburan, dll.) dengan 1 ketukan.
   - **Auto-Add / 1-Tap Save:** Setelah format valid atau tombol kategori ditekan, transaksi langsung tercatat tanpa form bertingkat yang bertele-tele.

### B. Dashboard & Ringkasan Keuangan
1. **Summary Hari Ini:**
   - Total pengeluaran hari ini.
   - Perbandingan dengan rata-rata harian atau batas harian.
   - List transaksi terkini hari ini.
2. **Summary Bulan Ini:**
   - Total pengeluaran bulan berjalan.
   - Breakdown per kategori (visual chart/progress bar).
   - Indikator sisa budget/anggaran bulanan.
3. **Filter & Navigasi Periode:**
   - Kemudahan melihat rekap harian, mingguan, dan bulanan.

### C. Bottom Navigation Bar
- **Beranda / Dashboard:** Summary hari ini & bulan ini + daftar transaksi terkini.
- **Tombol Tambah (+):** Tombol utama menonjol di tengah.
- **Laporan / Statistik:** Grafik tren pengeluaran, perbandingan mingguan/bulanan, riwayat lengkap dengan pencarian & filter.
- **Anggaran:** Anggaran bulanan + anggaran per kategori, status aman/waspada/melebihi.
- **Pengaturan:** Kategori kustom, transaksi berulang, budget limit, export/import data (SQL backup).

---

## 3. Arsitektur Teknologi

| Komponen | Pilihan Teknologi | Alasan |
|---|---|---|
| **Frontend Framework** | **React (Vite) + TypeScript** | Cepat, modular, ekosistem kaya, standar industri untuk SPA. |
| **Mobile Wrapper** | **Capacitor** | Cara paling mulus untuk mengubah Web App menjadi Native Android tanpa kehilangan performa atau mengubah struktur UI. Platform `android/` sudah ditambahkan. |
| **Styling & Icons** | **Tailwind CSS v4 + Lucide Icons** | Cepat untuk prototyping, adaptif terhadap design system di `design.md`. |
| **State Management** | **Zustand** | Ringan, minim boilerplate, mudah dihubungkan dengan database engine. |
| **Database (SQL)** | **SQLite via sql.js (WebAssembly)** yang dipersist ke **IndexedDB** | SQL relasional sungguhan (schema, index, `GROUP BY`, `SUM`) tanpa backend. sql.js juga berjalan di WebView Android (Capacitor), jadi kode database sama persis di web dan native. |
| **Data Adapter** | **Repository layer kustom** (`src/db/repo.ts`) | Abstraksi query SQL agar logika bisnis tidak terikat engine database, memudahkan migrasi ke SQLite native (`@capacitor-community/sqlite`) bila kelak dibutuhkan. |
| **Grafik** | **Recharts** | Area chart dengan tema gelap dan gradien sesuai `design.md`. |

---

## 4. Skema Database Relasional (SQL)

```sql
-- Tabel Kategori
CREATE TABLE categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    icon TEXT,
    color TEXT,
    type TEXT CHECK(type IN ('expense', 'income')) DEFAULT 'expense',
    is_default INTEGER DEFAULT 0
);

-- Tabel Transaksi
CREATE TABLE transactions (
    id TEXT PRIMARY KEY,
    amount REAL NOT NULL,
    type TEXT CHECK(type IN ('expense', 'income')) DEFAULT 'expense',
    category_id TEXT,
    description TEXT,
    raw_input TEXT,
    transaction_date TEXT NOT NULL, -- format: YYYY-MM-DD
    created_at TEXT NOT NULL,       -- format ISO timestamp
    FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE SET NULL
);

-- Tabel Budget Bulanan (keseluruhan)
CREATE TABLE budgets (
    month_year TEXT PRIMARY KEY,    -- format: YYYY-MM (anggaran per bulan, keseluruhan)
    amount_limit REAL NOT NULL CHECK (amount_limit >= 0)
);

-- Tabel Anggaran per Kategori
CREATE TABLE category_budgets (
    month_year TEXT NOT NULL,
    category_id TEXT NOT NULL,
    amount_limit REAL NOT NULL CHECK (amount_limit >= 0),
    PRIMARY KEY (month_year, category_id),
    FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE CASCADE
);

-- Tabel Transaksi Berulang (kos, listrik, langganan, gaji)
CREATE TABLE recurring (
    id TEXT PRIMARY KEY,
    description TEXT NOT NULL,
    amount REAL NOT NULL CHECK (amount > 0),
    type TEXT CHECK (type IN ('expense', 'income')) DEFAULT 'expense',
    category_id TEXT,
    day_of_month INTEGER NOT NULL CHECK (day_of_month BETWEEN 0 AND 28) DEFAULT 1, -- 0 = akhir bulan (gaji/tagihan tanggal 29–31)
    is_active INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE SET NULL
);

-- Kolom link transaksi hasil materialisasi recurring (ditambahkan via migrate() pada DB lama)
-- transactions.recurring_id TEXT
-- Catatan: DB lama dengan CHECK day_of_month 1–28 di-rebuild oleh migrate()
-- (CREATE recurring_v2 + INSERT SELECT + DROP + RENAME) supaya bisa pakai 0 = akhir bulan.

-- Tabel meta (flag data contoh, timestamp backup terakhir, dsb.)
CREATE TABLE meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

-- Index untuk optimasi query harian & bulanan
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions (transaction_date);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions (category_id);
CREATE INDEX IF NOT EXISTS idx_category_budgets_month ON category_budgets (month_year);
```

> Implementasi DDL yang sebenarnya ada di `src/db/schema.sql` (idempotent, `CREATE TABLE IF NOT EXISTS`).

---

## 5. Struktur Folder Proyek

```
cashflow/
├── android/                   # Project native Android (Capacitor) — sudah dibuat
├── dist/                      # Build produksi (dipakai Capacitor)
├── public/                    # Aset statis (favicon.svg)
├── src/
│   ├── components/
│   │   ├── budget/            # Halaman Anggaran
│   │   ├── charts/            # SpendingAreaChart (mingguan) & SpendingBarChart (bulanan, Recharts)
│   │   ├── common/            # ConfirmDialog, Toast (dengan tombol aksi Undo/Pulihkan)
│   │   ├── dashboard/         # HomePage, SummaryCards, ChartPanel, CategoryPanel
│   │   ├── layout/            # TopBar, BottomNav (FAB + di tengah)
│   │   ├── reports/           # Halaman Laporan + HistorySection (riwayat, pencarian & filter)
│   │   ├── settings/          # Halaman Pengaturan (kategori, recurring, ekspor/impor, backup)
│   │   └── transaction/       # QuickAddSheet, EditTransactionSheet, RecentTransactions, TransactionRow
│   ├── db/
│   │   ├── database.ts        # Inisialisasi sql.js + persist ke IndexedDB + migrate + cadangan otomatis
│   │   ├── schema.sql         # DDL SQL
│   │   ├── repo.ts            # Query SQL (transaksi, kategori, ringkasan, anggaran, recurring)
│   │   └── seed.ts            # Kategori bawaan + data contoh
│   ├── store/                 # Zustand store (useCashflowStore)
│   ├── types/                 # TypeScript interfaces
│   ├── utils/                 # parser.ts (+test), date.ts, format.ts, icons.tsx, id.ts, rollover.ts (+test: logika pergantian bulan)
│   ├── App.tsx
│   └── main.tsx
├── capacitor.config.ts        # Konfigurasi pembungkus Android
├── design.md                  # Panduan visual (diadaptasi untuk Cashflow)
├── project.md                 # Dokumen spesifikasi dan roadmap ini
├── package.json
└── vite.config.ts
```

---

## 6. Roadmap & Timeline Pengembangan

### A. Timeline Harian (Sprint 1: Core Foundation - 5 Hari)
- **Hari 1:** Inisialisasi Vite + React + TypeScript + Tailwind CSS v4. Setup struktur folder, koneksi SQL adapter web (`sql.js` WebAssembly + IndexedDB persistence).
- **Hari 2:** Pembuatan Database Schema, CRUD Repository untuk transaksi & kategori menggunakan query SQL murni.
- **Hari 3:** Pengerjaan Bottom Navigation Bar dengan 4 menu utama (**Beranda**, **Laporan**, **Anggaran**, **Pengaturan**) dan tombol (+) melayang di tengah (Prominent Center Action) serta layout mobile responsif.
- **Hari 4:** Implementasi algoritma Text Format Parser (deteksi nominal, regex format shorthand `15k`, `20.000`, kategori & catatan) + tombol quick-chips kategori.
- **Hari 5:** Integrasi input transaksi langsung ke database SQL dan verifikasi query summary harian & bulanan secara realtime.

### B. Timeline Mingguan (Sprint 2 - 4: Fitur Lengkap & Native Packaging)
- **Minggu 1 (Core Web MVP):**
  - Implementasi tampilan Daily Summary & Monthly Summary di dashboard.
  - Form input modal/bottom sheet yang otomatis tersimpan saat submit.
  - Filter daftar transaksi per hari.
- **Minggu 2 (Analytics & User Experience):**
  - Implementasi grafik pengeluaran mingguan/bulanan.
  - Pengaturan Kategori & penetapan target Budget bulanan.
  - Integrasi panduan tampilan sesuai `design.md`.
- **Minggu 3 (Database Optimization & Backup):**
  - Fitur Export/Import database SQL (backup file `.db` atau `.sqlite`).
  - Dark mode dan micro-animation (haptic feedback saat add transaksi).
- **Minggu 4 (Convert to Android Native via Capacitor):**
  - Instalasi `@capacitor/core`, `@capacitor/android`, dan `@capacitor/cli`.
  - Inisialisasi folder `android/`, generate splash screen dan app icon.
  - Runtime SQLite tetap memakai `sql.js` (WebAssembly di WebView) sehingga kode basis 100% sama antara web dan Android tanpa konfigurasi native SQL tambahan.
  - Build dan uji coba file APK di emulator/perangkat Android fisik.

### C. Timeline Bulanan (Post-MVP & Scaling)
- **Bulan 1:** Peluncuran versi Web & Alpha APK untuk pengujian penggunaan harian pribadi/internal.
- **Bulan 2:** Fitur advanced seperti OCR scan struk belanja (jika diperlukan) atau notifikasi harian reminder catat pengeluaran.
- **Bulan 3:** Opsional Cloud Sync (pilihan sinkronisasi database lokal ke server/Supabase PostgreSQL jika pengguna ganti HP) dan publikasi ke Google Play Store.

---

## 7. Format Input Parser (Spesifikasi Masukan Cepat)

Mendukung input teks natural tanpa membuka banyak input field:
1. `[nominal] [kategori/keterangan]` -> Contoh: `25000 Nasi goreng`
2. `[nominal shorthand] [kategori]` -> Contoh: `25k makan`, `1.5jt sewa kos`
3. `[kategori] [nominal]` -> Contoh: `Bensin 20000`
4. Tombol kategori (Chip): Sentuh chip `Makan`, otomatis mengisi kategori, user cukup mengetik angka nominal atau sebaliknya.

---

## 8. Status Implementasi & Langkah Selanjutnya

**Sudah selesai (Fitur Lengkap Web + Siap Android):**
- Quick input natural (`25k makan siang`, `1,5jt gaji`, chip kategori auto-add), bottom sheet, pemilih tanggal, kata kunci tanggal "kemarin" di teks.
- Edit transaksi (bottom sheet ubah nominal, tipe, kategori, deskripsi, tanggal) + tombol Undo (Urungkan) pada toast.
- Dashboard: ringkasan hari ini (+ delta vs rata-rata 6 hari sebelumnya; "Belum ada pengeluaran hari ini" bila kosong), bulan ini (+ delta vs bulan lalu), sisa anggaran, grafik 7 hari (dengan konteks total), kategori teratas (+ nominal), transaksi terbaru.
- Laporan mingguan & bulanan dengan navigasi periode (mingguan = grafik area, bulanan = grafik batang per hari), rincian kategori, kartu selisih (+/− konsisten), serta **Riwayat Lengkap** dengan pencarian teks dan filter kategori/tanggal.
- Anggaran: anggaran bulanan dengan carry-over otomatis ke bulan baru, warna status konsisten (Aman hijau / Waspada oranye / Melebihi merah, termasuk kotak peringatan), serta **anggaran per kategori** dengan auto-copy ke bulan berikutnya. Bar kategori hanya tampil untuk kategori yang punya batas (= pemakaian batas).
- Transaksi berulang: kos, listrik, langganan, gaji otomatis dicatat bulanan; bisa **diedit** (keterangan, nominal, tipe, kategori, tanggal) dan ada opsi **akhir bulan** (`day_of_month = 0`, menyesuaikan panjang bulan) untuk gaji/tagihan tanggal 29–31.
- Data & Cadangan: `navigator.storage.persist()`, info timestamp backup terakhir, tombol muat data contoh hanya saat database kosong, **cadangan otomatis sebelum aksi destruktif** (impor file `.sqlite` **dan** hapus semua transaksi) + opsi pulihkan dengan label alasan.
- Ekspor native Android: di WebView, ekspor menulis file via `@capacitor/filesystem` lalu membuka share sheet `@capacitor/share` (unduhan `<a download>` tidak andal di WebView); di browser tetap unduhan biasa.
- Palet visual "biru senja" (lihat `design.md`): aksen `#7fb2e5` hanya untuk elemen interaktif & grafik, angka uang warna teks biasa, tanpa glow/gradien.
- Pengujian: 24 unit test Vitest — parser (format `1,5jt`, `20.000`, `2 kopi 30k`, kata kunci "kemarin") + logika pergantian bulan (`rollover.ts` dengan `vi.setSystemTime`: carry-over anggaran Des→Jan idempoten, "Kos Bulanan" tercatat tepat sekali walau dibuka tanggal 3 / refresh berkali-kali, opsi akhir bulan menyesuaikan Februari & tahun kabisat).
- Capacitor terpasang, `capacitor.config.ts` (`com.cashflow.app`), folder `android/` sudah disinkronkan.

**Langkah selanjutnya (butuh Android Studio / JDK):**
1. `npm run cap:sync` lalu `npm run cap:open` untuk membuka project Android di Android Studio.
2. Ganti ikon & splash screen bawaan Capacitor dengan ikon Cashflow.
3. Build APK debug/rilis dan uji di emulator/perangkat fisik — **uji khusus: tombol Unduh cadangan di Pengaturan** (harus membuka share sheet / penyimpan file, bukan gagal diam).
4. Opsional: integrasi `@capacitor/haptics` untuk getaran native, migrasi ke SQLite native, atau cloud sync.

**Backlog fitur (mulai SETELAH 2 minggu pemakaian APK harian):**
- Favorit / input cepat sekali ketuk (transaksi yang sering diulang).
- Proyeksi pengeluaran akhir bulan (berdasar tren berjalan).
- Target tabungan bulanan.

**Perintah:**
- `npm run dev` — jalankan di browser (http://localhost:5173).
- `npm run test` — jalankan unit test (Vitest).
- `npm run build` — type-check + build produksi ke `dist/`.
- `npm run cap:sync` — build lalu salin aset web ke project Android.
- `npm run cap:open` — buka project Android di Android Studio.

### Perbaikan Bug Penting
- **Bug "Gagal memuat database":** `migrate()` awalnya memakai helper global `all()` yang membaca variabel `db` global — padahal migrasi berjalan di dalam `openNew()` sebelum `db` ditugaskan, sehingga aplikasi gagal total saat membuka database tersimpan. Perbaikan: `migrate()` kini menjalankan `PRAGMA table_info` langsung pada instance `Database` yang diberikan (`database.exec()`), yang sekaligus memperbaiki jalur impor database.
