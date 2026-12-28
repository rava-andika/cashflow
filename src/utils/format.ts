const numberFormatter = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

export function formatNumber(n: number): string {
  return numberFormatter.format(Math.round(n));
}

export function formatRupiah(n: number): string {
  return `Rp ${formatNumber(n)}`;
}

/** Format ringkas untuk sumbu grafik / ruang sempit: 25rb, 1,5jt, 2,1M */
export function formatCompact(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${trim(abs / 1_000_000_000)}M`;
  if (abs >= 1_000_000) return `${sign}${trim(abs / 1_000_000)}jt`;
  if (abs >= 1_000) return `${sign}${trim(abs / 1_000)}rb`;
  return `${sign}${Math.round(abs)}`;
}

function trim(v: number): string {
  const rounded = Math.round(v * 10) / 10;
  return String(rounded).replace('.', ',');
}

export function clampPercent(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

/** Membaca angka dari input teks bebas: "25000", "25.000", "25k", "1,5jt" */
export function parseAmountText(raw: string): number | null {
  const t = raw.trim().toLowerCase().replace(/^rp\.?\s*/, '');
  if (!t) return null;
  let mult = 1;
  let body = t;
  if (/(k|rb|ribu)$/.test(body)) {
    mult = 1_000;
    body = body.replace(/(k|rb|ribu)$/, '').trim();
  } else if (/(jt|juta)$/.test(body)) {
    mult = 1_000_000;
    body = body.replace(/(jt|juta)$/, '').trim();
  }
  if (!/^\d[\d.,]*$/.test(body)) return null;
  const sepCount = (body.match(/[.,]/g) ?? []).length;
  let value: number;
  if (mult > 1 && sepCount === 1) {
    const [a, b] = body.split(/[.,]/);
    if (b.length <= 2) value = parseFloat(`${a}.${b}`);
    else value = parseFloat(body.replace(/[.,]/g, ''));
  } else if (/^\d{1,3}([.,]\d{3})+$/.test(body)) {
    value = parseFloat(body.replace(/[.,]/g, ''));
  } else if (/^\d+$/.test(body)) {
    value = parseFloat(body);
  } else if (sepCount === 1) {
    const [a, b] = body.split(/[.,]/);
    if (b.length <= 2) value = parseFloat(`${a}.${b}`);
    else return null;
  } else {
    return null;
  }
  if (!Number.isFinite(value)) return null;
  const amount = Math.round(value * mult);
  return amount > 0 ? amount : null;
}
