import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { buildPacingSeries, formatUnitValue } from '../../lib/analytics';
import { formatNumberLocale } from '../../lib/calendar';
import type { KPI, Language } from '../../lib/types';

export const ActualVsIdealChart: React.FC<{
  kpi: KPI;
  lang: Language;
  expectedLabel: string;
  actualLabel: string;
}> = ({ kpi, lang, expectedLabel, actualLabel }) => {
  const data = buildPacingSeries(kpi, lang, 9);

  return (
    <div className="w-full h-[260px] sm:h-[300px]" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 16, left: 0, bottom: 4 }}>
          <defs>
            <linearGradient id="madarActualGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--accent-main)" stopOpacity={0.28} />
              <stop offset="95%" stopColor="var(--accent-main)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 4" stroke="var(--border-subtle)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
            axisLine={false}
            tickLine={false}
            width={48}
            tickFormatter={(v) => formatNumberLocale(Number(v), lang, 0)}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: '14px',
              fontSize: '12px',
              color: 'var(--text-primary)',
              boxShadow: 'var(--shadow-glass)',
            }}
            formatter={(val, name) => {
              const label = name === 'ideal' ? expectedLabel : actualLabel;
              return [
                val !== null && val !== undefined
                  ? formatUnitValue(Number(val), kpi.unitType, kpi.unitLabel, lang)
                  : '—',
                label,
              ];
            }}
          />
          <Line
            type="monotone"
            dataKey="ideal"
            stroke="var(--text-muted)"
            strokeWidth={2}
            strokeDasharray="6 5"
            dot={false}
            activeDot={{ r: 4, fill: 'var(--text-muted)' }}
          />
          <Area
            type="monotone"
            dataKey="actual"
            stroke="var(--accent-main)"
            strokeWidth={2.75}
            fill="url(#madarActualGrad)"
            connectNulls={false}
            dot={{ r: 3.5, fill: 'var(--accent-main)', strokeWidth: 0 }}
            activeDot={{ r: 6, fill: 'var(--accent-main)' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export const CategoryProgressChart: React.FC<{
  data: Array<{ name: string; progress: number; color: string; count: number }>;
  lang: Language;
  progressLabel: string;
}> = ({ data, lang, progressLabel }) => {
  if (data.length === 0) return null;

  return (
    <div className="w-full h-[240px]" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 4" stroke="var(--border-subtle)" horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 100]}
            tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${formatNumberLocale(Number(v), lang, 0)}%`}
          />
          <YAxis
            type="category"
            dataKey="name"
            tick={{ fontSize: 12, fill: 'var(--text-secondary)' }}
            axisLine={false}
            tickLine={false}
            width={88}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: '14px',
              fontSize: '12px',
              color: 'var(--text-primary)',
            }}
            formatter={(val) => [`${formatNumberLocale(Number(val), lang, 1)}%`, progressLabel]}
          />
          <Bar dataKey="progress" radius={[0, 8, 8, 0]} barSize={18}>
            {data.map((entry, idx) => (
              <Cell key={idx} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
