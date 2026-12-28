import { useId } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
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

function ChartTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;
  return (
    <div className="rounded-xl border border-line bg-surface/95 px-3 py-2 shadow-xl backdrop-blur">
      <p className="text-[11px] text-muted">{tooltipDateLabel(point.date)}</p>
      <p className="font-mono text-sm font-semibold text-accent">{formatRupiah(point.expense)}</p>
      {point.income > 0 && (
        <p className="font-mono text-xs text-success">+ {formatRupiah(point.income)}</p>
      )}
    </div>
  );
}

interface SpendingAreaChartProps {
  data: DayPoint[];
  height?: number;
}

/** Grafik area pengeluaran: garis aksen biru senja (#7FB2E5) */
export function SpendingAreaChart({ data, height = 230 }: SpendingAreaChartProps) {
  const rawId = useId();
  const gradientId = `spend-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 6, left: -8, bottom: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7FB2E5" stopOpacity={0.4} />
              <stop offset="55%" stopColor="#7FB2E5" stopOpacity={0.14} />
              <stop offset="100%" stopColor="#7FB2E5" stopOpacity={0} />
            </linearGradient>
          </defs>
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
            cursor={{ stroke: '#3A4048', strokeWidth: 1 }}
            content={(props) => <ChartTooltip {...(props as unknown as TooltipProps)} />}
          />
          <Area
            type="monotone"
            dataKey="expense"
            stroke="#7FB2E5"
            strokeWidth={2.5}
            fill={`url(#${gradientId})`}
            dot={false}
            activeDot={{ r: 4, fill: '#7FB2E5', stroke: '#121416', strokeWidth: 2 }}
            animationDuration={550}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
