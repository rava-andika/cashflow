import initSqlJs, { type Database, type SqlValue } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import schemaSql from './schema.sql?raw';

const IDB_NAME = 'cashflow-store';
const IDB_STORE = 'kv';
const DB_KEY = 'sqlite-db';
const BACKUP_KEY = 'backup-pre-import';

let db: Database | null = null;
let sqlPromise: Promise<Awaited<ReturnType<typeof initSqlJs>>> | null = null;
let persistChain: Promise<void> = Promise.resolve();

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Gagal membuka IndexedDB'));
  });
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  const idb = await openIdb();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error ?? new Error('Gagal membaca IndexedDB'));
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const idb = await openIdb();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Gagal menulis IndexedDB'));
  });
}

function getSql() {
  if (!sqlPromise) {
    sqlPromise = initSqlJs({ locateFile: () => wasmUrl });
  }
  return sqlPromise;
}

function ensureDb(): Database {
  if (!db) throw new Error('Database belum diinisialisasi');
  return db;
}

function applyPragmas(database: Database) {
  database.run('PRAGMA foreign_keys = ON;');
}

function openNew(database: Database): Database {
  applyPragmas(database);
  database.run(schemaSql);
  migrate(database);
  return database;
}

/** Migrasi ringan untuk database lama (mis. tambah kolom recurring_id) */
function migrate(database: Database): void {
  // Penting: query `database` yang diberikan, BUKAN global `all()` —
  // saat ini variabel `db` global belum/belum tepat ditugaskan.
  const result = database.exec('PRAGMA table_info(transactions)');
  const nameIdx = result[0]?.columns.indexOf('name') ?? -1;
  const cols = (result[0]?.values ?? []).map((row) => String(row[nameIdx]));
  if (!cols.includes('recurring_id')) {
    database.run('ALTER TABLE transactions ADD COLUMN recurring_id TEXT');
  }

  // Tabel recurring versi lama membatasi day_of_month 1–28; versi baru
  // mengizinkan 0 = akhir bulan. Bangun ulang bila masih pakai CHECK lama.
  const sqlRows = database.exec("SELECT sql FROM sqlite_master WHERE type='table' AND name='recurring'");
  const createSql = String(sqlRows[0]?.values[0]?.[0] ?? '');
  if (createSql.includes('BETWEEN 1 AND 28')) {
    database.run(`
      CREATE TABLE IF NOT EXISTS recurring_v2 (
        id TEXT PRIMARY KEY,
        description TEXT NOT NULL,
        amount REAL NOT NULL CHECK (amount > 0),
        type TEXT NOT NULL CHECK (type IN ('expense', 'income')) DEFAULT 'expense',
        category_id TEXT,
        day_of_month INTEGER NOT NULL CHECK (day_of_month BETWEEN 0 AND 28) DEFAULT 1,
        is_active INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE SET NULL
      );
    `);
    database.run('INSERT INTO recurring_v2 SELECT id, description, amount, type, category_id, day_of_month, is_active FROM recurring');
    database.run('DROP TABLE recurring');
    database.run('ALTER TABLE recurring_v2 RENAME TO recurring');
  }
}

/** Inisialisasi database SQLite (dari IndexedDB bila ada, atau buat baru) */
export async function initDatabase(): Promise<{ fresh: boolean }> {
  const SQL = await getSql();
  const saved = await idbGet<Uint8Array>(DB_KEY);
  if (saved && saved.byteLength > 0) {
    try {
      db = openNew(new SQL.Database(saved));
      return { fresh: false };
    } catch (err) {
      console.error('Database tersimpan rusak, membuat baru:', err);
    }
  }
  db = openNew(new SQL.Database());
  await persist();
  return { fresh: true };
}

/** Simpan snapshot database ke IndexedDB (berurutan agar tidak balapan) */
export function persist(): Promise<void> {
  persistChain = persistChain
    .then(async () => {
      if (!db) return;
      const bytes = db.export();
      await idbSet(DB_KEY, bytes);
    })
    .catch((err) => {
      console.error('Gagal menyimpan database:', err);
    });
  return persistChain;
}

export function all<T>(sql: string, params: SqlValue[] = []): T[] {
  const database = ensureDb();
  const stmt = database.prepare(sql);
  try {
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as unknown as T);
    }
    return rows;
  } finally {
    stmt.free();
  }
}

export function run(sql: string, params: SqlValue[] = []): void {
  ensureDb().run(sql, params);
}

export function transaction<T>(fn: () => T): T {
  const database = ensureDb();
  database.run('BEGIN');
  try {
    const result = fn();
    database.run('COMMIT');
    return result;
  } catch (err) {
    database.run('ROLLBACK');
    throw err;
  }
}

/** Ekspor seluruh isi database sebagai file SQLite */
export function exportDatabaseBytes(): Uint8Array {
  return ensureDb().export();
}

/**
 * Minta browser mempertahankan IndexedDB agar data tidak dihapus otomatis
 * saat storage dipadatkan. Best-effort — tidak semua browser mengabulkan.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch (err) {
    console.warn('navigator.storage.persist() gagal:', err);
  }
  return false;
}

export interface BackupRecord {
  bytes: Uint8Array;
  at: string; // ISO timestamp
  /** Alasan cadangan dibuat, mis. "sebelum impor" / "sebelum hapus semua" */
  reason: string;
}

/**
 * Cadangan otomatis sebelum aksi destruktif (impor / hapus semua transaksi).
 * Disimpan terpisah dari snapshot utama sehingga tidak tertimpa.
 */
export async function saveAutoBackup(bytes: Uint8Array, reason: string): Promise<void> {
  await idbSet(BACKUP_KEY, { bytes, at: new Date().toISOString(), reason } satisfies BackupRecord);
}

export async function getAutoBackup(): Promise<BackupRecord | undefined> {
  return idbGet<BackupRecord>(BACKUP_KEY);
}

/** Ganti database aktif dengan file SQLite impor */
export async function replaceDatabaseWithBytes(bytes: Uint8Array): Promise<void> {
  const SQL = await getSql();
  // Validasi file benar-benar SQLite yang bisa dibuka
  const next = new SQL.Database(bytes);
  try {
    next.exec('SELECT name FROM sqlite_master LIMIT 1');
  } catch (err) {
    next.close();
    throw err;
  }
  openNew(next);
  if (db) db.close();
  db = next;
  await persist();
}

