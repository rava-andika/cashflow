import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseQuickInput } from './parser';
import { parseAmountText } from './format';
import type { Category } from '../types';

const mockCategories: Category[] = [
  { id: 'cat-makan', name: 'Makan & Minum', icon: 'utensils', color: '#FF9F0A', type: 'expense', isDefault: true },
  { id: 'cat-transport', name: 'Transportasi', icon: 'car', color: '#00E5FF', type: 'expense', isDefault: true },
  { id: 'cat-belanja', name: 'Belanja', icon: 'shopping-bag', color: '#BF5AF2', type: 'expense', isDefault: true },
  { id: 'cat-tagihan', name: 'Tagihan & Utilitas', icon: 'receipt', color: '#FF453A', type: 'expense', isDefault: true },
  { id: 'cat-gaji', name: 'Gaji', icon: 'wallet', color: '#30D158', type: 'income', isDefault: true },
  { id: 'cat-bonus', name: 'Bonus', icon: 'gift', color: '#FFD60A', type: 'income', isDefault: true },
  { id: 'cat-income-lain', name: 'Pemasukan Lain', icon: 'trending-up', color: '#64D2FF', type: 'income', isDefault: true },
];

describe('parseAmountText', () => {
  it('membaca nominal bulat sederhana (15k, 20.000, 50000)', () => {
    expect(parseAmountText('15k')).toBe(15_000);
    expect(parseAmountText('15K')).toBe(15_000);
    expect(parseAmountText('20.000')).toBe(20_000);
    expect(parseAmountText('50000')).toBe(50_000);
    expect(parseAmountText('25rb')).toBe(25_000);
    expect(parseAmountText('100ribu')).toBe(100_000);
  });

  it('membaca nominal koma dan jutaan (1,5jt, 2.5jt, 10juta)', () => {
    expect(parseAmountText('1,5jt')).toBe(1_500_000);
    expect(parseAmountText('1.5jt')).toBe(1_500_000);
    expect(parseAmountText('2,5juta')).toBe(2_500_000);
    expect(parseAmountText('10jt')).toBe(10_000_000);
    expect(parseAmountText('0.5jt')).toBe(500_000);
  });

  it('menolak teks tanpa angka yang valid', () => {
    expect(parseAmountText('')).toBeNull();
    expect(parseAmountText('kopi')).toBeNull();
    expect(parseAmountText('abc')).toBeNull();
  });
});

describe('parseQuickInput', () => {
  it('kasus: 1,5jt (gaji 1,5jt)', () => {
    const res = parseQuickInput('gaji 1,5jt', mockCategories);
    expect(res.amount).toBe(1_500_000);
    expect(res.hasAmountToken).toBe(true);
    expect(res.detectedType).toBe('income');
    expect(res.categoryId).toBe('cat-gaji');
    expect(res.description).toBe('gaji');
  });

  it('kasus: 20.000 (bensin 20.000)', () => {
    const res = parseQuickInput('bensin 20.000', mockCategories);
    expect(res.amount).toBe(20_000);
    expect(res.hasAmountToken).toBe(true);
    expect(res.detectedType).toBe('expense');
    expect(res.categoryId).toBe('cat-transport');
    expect(res.description).toBe('bensin');
  });

  it('kasus: 2 kopi 30k (angka kuantitas 2 tidak keliru dibaca sebagai nominal)', () => {
    const res = parseQuickInput('2 kopi 30k', mockCategories);
    expect(res.amount).toBe(30_000);
    expect(res.hasAmountToken).toBe(true);
    expect(res.detectedType).toBe('expense');
    expect(res.categoryId).toBe('cat-makan');
    expect(res.description).toBe('2 kopi');
  });

  it('kasus: tanpa nominal (hanya deskripsi)', () => {
    const res = parseQuickInput('makan siang padang', mockCategories);
    expect(res.amount).toBeNull();
    expect(res.hasAmountToken).toBe(false);
    expect(res.detectedType).toBe('expense');
    expect(res.categoryId).toBe('cat-makan');
    expect(res.description).toBe('makan siang padang');
  });

  it('kasus: nominal di depan (25k makan siang)', () => {
    const res = parseQuickInput('25k makan siang', mockCategories);
    expect(res.amount).toBe(25_000);
    expect(res.hasAmountToken).toBe(true);
    expect(res.detectedType).toBe('expense');
    expect(res.categoryId).toBe('cat-makan');
    expect(res.description).toBe('makan siang');
  });

  it('kasus: kata kunci income (bonus 500k, freelance 2jt)', () => {
    const r1 = parseQuickInput('bonus 500k', mockCategories);
    expect(r1.amount).toBe(500_000);
    expect(r1.detectedType).toBe('income');
    expect(r1.categoryId).toBe('cat-bonus');

    const r2 = parseQuickInput('freelance web 2jt', mockCategories);
    expect(r2.amount).toBe(2_000_000);
    expect(r2.detectedType).toBe('income');
    expect(r2.categoryId).toBe('cat-income-lain');
  });

  it('mengembalikan nilai kosong saat input hanya whitespace', () => {
    const res = parseQuickInput('   ', mockCategories);
    expect(res.amount).toBeNull();
    expect(res.description).toBe('');
    expect(res.hasAmountToken).toBe(false);
  });
});

describe('parseQuickInput: kata kunci tanggal', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('membaca "kemarin" → tanggal kemarin, kata tidak masuk deskripsi', () => {
    vi.setSystemTime(new Date(2027, 0, 10));
    const res = parseQuickInput('25k makan siang kemarin', mockCategories);
    expect(res.amount).toBe(25_000);
    expect(res.categoryId).toBe('cat-makan');
    expect(res.dateISO).toBe('2027-01-09');
    expect(res.description).toBe('makan siang');
  });

  it('tanpa kata kunci tanggal → dateISO null (pakai date picker)', () => {
    vi.setSystemTime(new Date(2027, 0, 10));
    const res = parseQuickInput('25k makan siang', mockCategories);
    expect(res.dateISO).toBeNull();
  });

  it('menangani pergantian bulan: kemarin dari tanggal 1', () => {
    vi.setSystemTime(new Date(2027, 0, 1));
    const res = parseQuickInput('kemarin 50rb bensin', mockCategories);
    expect(res.dateISO).toBe('2026-12-31');
    expect(res.amount).toBe(50_000);
    expect(res.categoryId).toBe('cat-transport');
  });
});
