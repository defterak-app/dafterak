import { useMemo } from 'react';

export function BarPairChart({
  data,
  height = 140,
  labelFor,
}: {
  data: { key: string; income: number; expenses: number }[];
  height?: number;
  labelFor?: (key: string) => string;
}) {
  const width = 320;
  const padBottom = 18;
  const chartHeight = height - padBottom;
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expenses]));
  const slot = width / Math.max(1, data.length);
  const barW = Math.max(3, Math.min(10, slot / 3));

  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="الدخل مقابل المصاريف">
      {[0.25, 0.5, 0.75, 1].map((tick) => (
        <line
          key={tick}
          x1={0}
          x2={width}
          y1={chartHeight - chartHeight * tick}
          y2={chartHeight - chartHeight * tick}
          stroke="var(--line)"
          strokeWidth={0.6}
          strokeDasharray="2 4"
        />
      ))}
      {data.map((item, index) => {
        const x = index * slot + slot / 2;
        const incomeH = (item.income / max) * (chartHeight - 4);
        const expenseH = (item.expenses / max) * (chartHeight - 4);
        return (
          <g key={item.key}>
            <rect
              x={x - barW - 1}
              y={chartHeight - incomeH}
              width={barW}
              height={Math.max(0, incomeH)}
              rx={2}
              fill="var(--mine)"
              opacity={0.9}
            />
            <rect
              x={x + 1}
              y={chartHeight - expenseH}
              width={barW}
              height={Math.max(0, expenseH)}
              rx={2}
              fill="var(--company)"
              opacity={0.85}
            />
            {labelFor && (index % Math.ceil(data.length / 6) === 0 || index === data.length - 1) ? (
              <text x={x} y={height - 4} fontSize={8} fill="var(--ink-3)" textAnchor="middle">
                {labelFor(item.key)}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

export function NetLineChart({ data, height = 130 }: { data: { key: string; value: number }[]; height?: number }) {
  const width = 320;
  const pad = 6;
  const values = data.map((d) => d.value);
  const max = Math.max(1, ...values);
  const min = Math.min(0, ...values);
  const span = max - min || 1;
  const stepX = data.length > 1 ? (width - pad * 2) / (data.length - 1) : 0;
  const yFor = (value: number) => pad + ((max - value) / span) * (height - pad * 2);
  const points = data.map((d, index) => `${pad + index * stepX},${yFor(d.value)}`).join(' ');
  const zeroY = yFor(0);
  const areaPoints = `${pad},${zeroY} ${points} ${pad + (data.length - 1) * stepX},${zeroY}`;

  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="صافي اليوم">
      <defs>
        <linearGradient id="netfill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--mine)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--mine)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1={0} x2={width} y1={zeroY} y2={zeroY} stroke="var(--line)" strokeWidth={0.8} />
      <polygon points={areaPoints} fill="url(#netfill)" />
      <polyline points={points} fill="none" stroke="var(--mine)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {data.map((item, index) =>
        index === data.length - 1 ? (
          <circle key={item.key} cx={pad + index * stepX} cy={yFor(item.value)} r={3} fill="var(--mine)" />
        ) : null,
      )}
    </svg>
  );
}

export function WeekdayBars({
  data,
  height = 120,
}: {
  data: { label: string; value: number }[];
  height?: number;
}) {
  const max = Math.max(1, ...data.map((d) => Math.abs(d.value)));
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${data.length}, 1fr)`, gap: 6, alignItems: 'end', height }}>
      {data.map((item) => {
        const pct = (Math.abs(item.value) / max) * 100;
        return (
          <div key={item.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' }}>
            <div
              style={{
                width: '100%',
                height: `${Math.max(3, pct)}%`,
                borderRadius: 4,
                background: item.value >= 0 ? 'var(--mine)' : 'var(--danger)',
                opacity: 0.85,
              }}
            />
            <span style={{ fontSize: 9, color: 'var(--ink-3)' }}>{item.label}</span>
          </div>
        );
      })}
    </div>
  );
}

export function useChartData<T>(items: T[], map: (item: T) => { key: string; income: number; expenses: number }) {
  return useMemo(() => items.map(map), [items, map]);
}
