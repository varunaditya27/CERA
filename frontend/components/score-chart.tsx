'use client';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { strategies, type Strategy } from '../lib/experiment-datasets';

export type ScoreSeries = {
  strategy: Strategy;
  points: { new_measurements: number; best_observed: number }[];
  gaveUp: boolean;
};

const dash: Record<Strategy, string | undefined> = { fixed: undefined, repair: undefined, keep: '7 5' };
const format = (value: number) => value.toFixed(3);

export function ScoreChart({ series, title }: { series: ScoreSeries[]; title: string }) {
  const rows = Array.from({ length: 11 }, (_, i) => {
    const x = i * 10;
    const row: Record<string, number> = { x };
    for (const s of series) {
      const point = s.points.find((p) => p.new_measurements === x);
      if (point) row[s.strategy] = point.best_observed;
    }
    return row;
  });
  const values = series.flatMap((s) => s.points.map((p) => p.best_observed));
  const low = Math.min(...values);
  const high = Math.max(...values);
  const pad = (high - low || Math.abs(high) || 1) * 0.15;
  return (
    <figure className="chart">
      <figcaption>
        <strong>{title}</strong>
        <ul className="legend">
          {series.map((s) => (
            <li key={s.strategy}>
              <span className={`swatch swatch-${s.strategy}`} aria-hidden="true" />
              {strategies[s.strategy].name}
            </li>
          ))}
        </ul>
      </figcaption>
      <div className="chart-plot">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={rows}
            margin={{ top: 16, right: 24, bottom: 8, left: 8 }}
            title={title}
            desc="Best score found so far against the number of variants tested. Use the arrow keys to step through the points, or open the table below."
          >
            <CartesianGrid stroke="var(--color-rule)" strokeDasharray="2 4" vertical={false} />
            <XAxis
              dataKey="x"
              type="number"
              domain={[0, 100]}
              ticks={[0, 20, 40, 60, 80, 100]}
              stroke="var(--color-muted)"
              tickLine={false}
              label={{
                value: 'Variants tested',
                position: 'insideBottom',
                offset: -4,
                fill: 'var(--color-muted)',
              }}
              height={44}
            />
            <YAxis
              domain={[low - pad, high + pad]}
              tickFormatter={format}
              stroke="var(--color-muted)"
              tickLine={false}
              width={64}
            />
            <Tooltip
              formatter={(value, name) => [format(Number(value)), strategies[name as Strategy].name]}
              labelFormatter={(x) => `After ${x} tests`}
              contentStyle={{ borderRadius: 8, border: '1px solid var(--color-rule)' }}
            />
            {series.map((s, index) => (
              <Line
                key={s.strategy}
                dataKey={s.strategy}
                type="stepAfter"
                stroke={`var(--color-series-${s.strategy})`}
                strokeWidth={s.strategy === 'fixed' ? 3 : 2}
                strokeDasharray={dash[s.strategy]}
                dot={false}
                activeDot={{ r: 5 }}
                animationBegin={index * 350}
                animationDuration={1400}
                connectNulls={false}
              />
            ))}
            {series
              .filter((s) => s.gaveUp)
              .map((s) => {
                const last = s.points[s.points.length - 1];
                return (
                  <ReferenceDot
                    key={`stop-${s.strategy}`}
                    x={last.new_measurements}
                    y={last.best_observed}
                    r={7}
                    fill="var(--color-surface)"
                    stroke={`var(--color-series-${s.strategy})`}
                    strokeWidth={3}
                    label={{ value: 'gave up', position: 'top', fill: 'var(--color-ink)', fontSize: 13 }}
                  />
                );
              })}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="chart-table">
        <summary>Show as a table</summary>
        <table>
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr>
              <th scope="col">Variants tested</th>
              {series.map((s) => (
                <th scope="col" key={s.strategy}>
                  {strategies[s.strategy].name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.x}>
                <th scope="row">{row.x}</th>
                {series.map((s) => (
                  <td key={s.strategy}>
                    {row[s.strategy] === undefined ? 'stopped' : format(row[s.strategy])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
