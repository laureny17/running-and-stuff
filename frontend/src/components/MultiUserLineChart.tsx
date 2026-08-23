import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { colorForUser } from '../lib/chartColors.js';
import { EmptyState } from './EmptyState.js';
import styles from './MultiUserLineChart.module.css';

export interface ChartSeries {
  userId: string;
  displayName: string;
  values: number[];
}

function formatDateTick(dateStr: string): string {
  const [, month, day] = dateStr.split('-');
  return `${Number(month)}/${Number(day)}`;
}

function formatDateFull(dateStr: string): string {
  const date = new Date(`${dateStr}T00:00:00Z`);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function MultiUserLineChart({
  dates,
  series,
  valueLabel,
}: {
  dates: string[];
  series: ChartSeries[];
  valueLabel: string;
}) {
  const hasData = series.some((s) => s.values.some((v) => v > 0));

  if (dates.length === 0 || series.length === 0 || !hasData) {
    return <EmptyState text="not enough activity to show a graph yet." />;
  }

  const data = dates.map((date, i) => {
    const row: Record<string, string | number> = { date };
    for (const s of series) {
      row[s.userId] = s.values[i] ?? 0;
    }
    return row;
  });

  // thin out x-axis ticks so long ranges stay legible, especially on mobile
  const tickInterval = Math.max(0, Math.ceil(dates.length / 6) - 1);

  return (
    <div className={styles.wrap}>
      <div
        aria-label={`graph of ${valueLabel} from ${formatDateFull(dates[0]!)} to ${formatDateFull(dates[dates.length - 1]!)}, for ${series.length} ${series.length === 1 ? 'person' : 'people'}`}
      >
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
            <CartesianGrid stroke="var(--color-border)" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={formatDateTick}
              interval={tickInterval}
              padding={{ left: 12, right: 12 }}
              tick={{ fontSize: 12, fill: 'var(--color-muted)' }}
              tickLine={false}
              axisLine={{ stroke: 'var(--color-border)' }}
            />
            <YAxis
              tick={{ fontSize: 12, fill: 'var(--color-muted)' }}
              tickLine={false}
              axisLine={false}
              width={36}
              allowDecimals={false}
            />
            <Tooltip
              content={(props: TooltipRenderProps) => (
                <ChartTooltip {...props} valueLabel={valueLabel} />
              )}
            />
            {series.map((s) => (
              <Line
                key={s.userId}
                type="monotone"
                dataKey={s.userId}
                name={s.displayName}
                stroke={colorForUser(s.userId)}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className={styles.legend}>
        {series.map((s) => (
          <span className={styles.legendItem} key={s.userId}>
            <span className={styles.swatch} style={{ background: colorForUser(s.userId) }} />
            {s.displayName}
          </span>
        ))}
      </div>
    </div>
  );
}

// recharts' tooltip content typing varies awkwardly across versions and is difficult to satisfy
// exactly when passing extra props through; this narrow shape covers everything actually used.
interface TooltipRenderProps {
  active?: boolean;
  label?: string | number;
  payload?: ReadonlyArray<{
    dataKey?: unknown;
    value?: unknown;
    name?: unknown;
    color?: unknown;
  }>;
}

function ChartTooltip({
  active,
  payload,
  label,
  valueLabel,
}: TooltipRenderProps & { valueLabel: string }) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipDate}>{formatDateFull(String(label))}</p>
      {payload.map((entry) => (
        <div className={styles.tooltipRow} key={String(entry.dataKey)}>
          <span className={styles.swatch} style={{ background: String(entry.color) }} />
          {String(entry.name)}: {String(entry.value)} {valueLabel}
        </div>
      ))}
    </div>
  );
}
