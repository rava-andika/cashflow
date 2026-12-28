import type { Category, TxType } from '../types';
import { parseAmountText } from './format';
import { addDays, toISODate } from './date';

export interface ParsedQuickInput {
  amount: number | null;
  /** Jenis yang terdeteksi dari kata kunci (null jika tidak yakin) */
  detectedType: TxType | null;
  /** Kategori yang cocok dengan kata kunci (null jika tidak ada) */
  categoryId: string | null;
  /** Sisa teks setelah nominal dihapus */
  description: string;
  /** Ada token nominal yang berhasil dibaca */
  hasAmountToken: boolean;
  /**
   * Tanggal yang terdeteksi dari teks (null = hari ini, biarkan pakai
   * tanggal yang dipilih di date picker).
   */
  dateISO: string | null;
}

/** Kata kunci tambahan per kategori default (dicocokkan per kata) */
const ALIASES: Record<string, string[]> = {
  'cat-makan': [
    'makan', 'makanan', 'nasi', 'kopi', 'ayam', 'bakso', 'mie', 'mi', 'sarapan', 'jajan', 'snack',
    'minum', 'teh', 'cafe', 'kafe', 'resto', 'gofood', 'grabfood', 'pizza', 'burger', 'roti', 'buah',
  ],
  'cat-transport': ['bensin', 'ojek', 'ojol', 'gojek', 'grab', 'parkir', 'bus', 'kereta', 'tol', 'taksi', 'angkot', 'transport', 'transportasi', 'tiket'],
  'cat-belanja': ['belanja', 'baju', 'sepatu', 'tokopedia', 'shopee', 'supermarket', 'indomaret', 'alfamart', 'pasar', 'kebutuhan'],
  'cat-tagihan': ['listrik', 'pln', 'pdam', 'internet', 'wifi', 'pulsa', 'paket', 'kos', 'kost', 'kontrakan', 'sewa', 'cicilan', 'tagihan', 'langganan', 'asuransi', 'bpjs'],
  'cat-hiburan': ['nonton', 'bioskop', 'film', 'game', 'karaoke', 'hiburan', 'netflix', 'spotify', 'liburan', 'konser', 'wisata'],
  'cat-kesehatan': ['obat', 'dokter', 'apotek', 'vitamin', 'kesehatan', 'rumah sakit', 'klinik', 'cek', 'lab'],
  'cat-pendidikan': ['buku', 'kursus', 'kuliah', 'sekolah', 'pendidikan', 'ujian', 'alat tulis'],
  'cat-lainnya': ['lainnya', 'lain', 'lain-lain'],
  'cat-gaji': ['gaji', 'gajian', 'salary'],
  'cat-bonus': ['bonus', 'thr', 'hadiah', 'insentif'],
  'cat-income-lain': ['pemasukan', 'income', 'freelance', 'proyek', 'project', 'dividen', 'komisi', 'refund', 'cashback', 'penjualan', 'jual'],
};

const INCOME_KEYWORDS = new Set([
  'gaji', 'gajian', 'bonus', 'thr', 'pemasukan', 'income', 'freelance', 'dividen', 'komisi', 'refund', 'cashback', 'penjualan', 'jual', 'insentif', 'hadiah', 'salary',
]);

const SUFFIX_RE = /(k|rb|ribu|jt|juta)$/;

/** Kata kunci tanggal relatif → offset hari dari hari ini */
const DATE_KEYWORD_OFFSETS: Record<string, number> = {
  kemarin: -1,
  '2 hari lalu': -2,
};

function cleanAmountToken(rawToken: string): string {
  return rawToken.toLowerCase().replace(/^[^a-z0-9]+/, '').replace(/[^a-z0-9.,]+$/, '');
}

function isPlausibleAmount(cleaned: string): boolean {
  if (!cleaned) return false;
  if (SUFFIX_RE.test(cleaned)) return true;
  const digits = cleaned.replace(/\D/g, '');
  if (cleaned.includes('.') || cleaned.includes(',')) return digits.length >= 3;
  return digits.length >= 3 || digits === '0';
}

/**
 * Parser input cepat:
 *   "25k makan siang"      -> amount 25000, kategori Makan, deskripsi "makan siang"
 *   "bensin 50.000"        -> amount 50000, kategori Transport, deskripsi "bensin"
 *   "gaji 6,5jt"           -> income 6500000, kategori Gaji, deskripsi "gaji"
 */
export function parseQuickInput(raw: string, categories: Category[]): ParsedQuickInput {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { amount: null, detectedType: null, categoryId: null, description: '', hasAmountToken: false, dateISO: null };
  }

  // Deteksi kata kunci tanggal, mis. "kemarin" → tanggal kemarin
  const lower = trimmed.toLowerCase();
  let dateISO: string | null = null;
  for (const [keyword, offset] of Object.entries(DATE_KEYWORD_OFFSETS)) {
    if (lower.includes(keyword)) {
      dateISO = toISODate(addDays(new Date(), offset));
      break;
    }
  }

  const tokens = trimmed.split(/\s+/);
  let amount: number | null = null;
  let amountIndex = -1;

  for (let i = 0; i < tokens.length; i++) {
    const cleaned = cleanAmountToken(tokens[i]);
    if (!isPlausibleAmount(cleaned)) continue;
    const parsed = parseAmountText(cleaned);
    if (parsed !== null) {
      amount = parsed;
      amountIndex = i;
      break;
    }
  }

  // Kata-kata untuk pencocokan kategori (tanpa token nominal)
  const words = tokens
    .map((t, i) => ({ word: t.toLowerCase().replace(/[^\p{L}\p{N}-]+/gu, ''), index: i }))
    .filter((w) => w.word.length > 0 && w.index !== amountIndex);

  let best: { category: Category; pos: number } | null = null;

  for (const category of categories) {
    const terms = new Set<string>();
    terms.add(category.name.toLowerCase());
    for (const a of ALIASES[category.id] ?? []) terms.add(a);
    for (const term of terms) {
      if (term.includes(' ')) continue;
      const hit = words.find((w) => w.word === term);
      if (hit && (best === null || hit.index < best.pos)) {
        best = { category, pos: hit.index };
      }
    }
  }

  const anyIncomeKeyword = words.some((w) => INCOME_KEYWORDS.has(w.word));
  const detectedType: TxType | null = best ? best.category.type : anyIncomeKeyword ? 'income' : null;

  const description = tokens
    .filter((_, i) => i !== amountIndex)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
    // Kata kunci tanggal tidak perlu masuk deskripsi
    .replace(/\s*\b(kemarin|2 hari lalu)\b/gi, '')
    .trim();

  return {
    amount,
    detectedType,
    categoryId: best?.category.id ?? null,
    description,
    hasAmountToken: amount !== null,
    dateISO,
  };
}
