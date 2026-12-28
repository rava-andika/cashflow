import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { DayPoint } from '../../types';
import { parseISODate } from '../../utils/date';
import { formatCompact, formatRupiah } from '../../utils/format';

interface TooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ value?: number | string; payload?: DayPoint }>;
}

function tooltipDateLabel(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }).format(
    parseISODate(iso),
  );
}

function BarChartTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;
  return (
    <div className="rounded-xl border border-line bg-surface/95 px-3 py-2 shadow-xl backdrop-blur">
      <p className="text-[11px] text-muted">{tooltipDateLabel(point.date)}</p>
      <p className="font-mono text-sm font-semibold text-white">{formatRupiah(point.expense)}</p>
      {point.income > 0 && <p className="font-mono text-xs text-success">+ {formatRupiah(point.income)}</p>}
    </div>
  );
}

interface SpendingBarChartProps {
  data: DayPoint[];
  height?: number;
}

/**
 * Grafik batang pengeluaran — dipakai untuk mode bulanan karena pengeluaran
 * harian adalah angka terpisah per hari, bukan aliran yang mulus.
 */
export function SpendingBarChart({ data, height = 230 }: SpendingBarChartProps) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 12, right: 6, left: -8, bottom: 0 }} barCategoryGap="18%">
          <CartesianGrid stroke="#2B3037" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: '#A3ABB5', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
            minTickGap={12}
            tickMargin={8}
          />
          <YAxis
            tickFormatter={(v) => formatCompact(Number(v))}
            tick={{ fill: '#A3ABB5', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={56}
            tickCount={4}
          />
          <Tooltip
            cursor={{ fill: 'rgba(127, 178, 229, 0.06)' }}
            content={(props) => <BarChartTooltip {...(props as unknown as TooltipProps)} />}
          />
          <Bar dataKey="expense" fill="#7FB2E5" radius={[4, 4, 0, 0]} maxBarSize={26} animationDuration={550} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
