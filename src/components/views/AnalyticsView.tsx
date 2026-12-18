import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, Trash2 } from 'lucide-react';
import { usePreferences } from '../../hooks/usePreferences';
import { useWorkspace } from '../../hooks/useWorkspace';
import {
  computeGoalProgress,
  computeKpiPacing,
  computeTargetProgress,
  formatUnitValue,
} from '../../lib/analytics';
import { formatDateDisplay, formatNumberLocale } from '../../lib/calendar';
import { getCategoryLabel } from '../../lib/i18n';
import type { KPI } from '../../lib/types';
import { ActualVsIdealChart, CategoryProgressChart } from '../charts/PacingCharts';
import { PacingLabel } from '../ui/Primitives';

interface AnalyticsViewProps {
  initialKpiId?: string;
  onCheckInKpi: (kpi: KPI) => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ initialKpiId, onCheckInKpi }) => {
  const { t, lang } = usePreferences();
  const { categories, goals, targets, kpis, checkins, links, deleteCheckIn } = useWorkspace();

  const activeKpis = useMemo(() => kpis.filter((k) => k.status !== 'archived'), [kpis]);
  const [selectedKpiId, setSelectedKpiId] = useState<string>(initialKpiId || activeKpis[0]?.id || '');
  const [sortBy, setSortBy] = useState<'progress' | 'gap' | 'end'>('gap');
  const [sortAsc, setSortAsc] = useState(true);

  useEffect(() => {
    if (initialKpiId) setSelectedKpiId(initialKpiId);
    else if (!activeKpis.some((k) => k.id === selectedKpiId) && activeKpis[0]) {
      setSelectedKpiId(activeKpis[0].id);
    }
  }, [initialKpiId, activeKpis, selectedKpiId]);

  const selectedKpi = activeKpis.find((k) => k.id === selectedKpiId) || activeKpis[0];
  const selectedPacing = selectedKpi ? computeKpiPacing(selectedKpi) : null;

  const categoryData = useMemo(() => {
    const map = new Map<string, { sum: number; count: number; color: string; name: string }>();
    const add = (catIds: string[], pct: number) => {
      for (const cid of catIds) {
        const cat = categories.find((c) => c.id === cid);
        if (!cat) continue;
        const curr = map.get(cid) || { sum: 0, count: 0, color: cat.color, name: getCategoryLabel(cat, lang) };
        curr.sum += pct;
        curr.count += 1;
        map.set(cid, curr);
      }
    };
    goals.filter((g) => g.status !== 'archived').forEach((g) => add(g.categoryIds, computeGoalProgress(g, kpis, targets, links).actualPct));
    kpis.filter((k) => k.status !== 'archived').forEach((k) => add(k.categoryIds, computeKpiPacing(k).actualPct));
    targets.filter((ti) => ti.status !== 'archived').forEach((ti) => add(ti.categoryIds, computeTargetProgress(ti).actualPct));

    return Array.from(map.values())
      .map((item) => ({
        name: item.name,
        color: item.color,
        count: item.count,
        progress: Math.round((item.sum / item.count) * 10) / 10,
      }))
      .sort((a, b) => b.progress - a.progress);
  }, [categories, goals, kpis, targets, links, lang]);

  const sortedTableRows = useMemo(() => {
    const rows = activeKpis.map((kpi) => ({ kpi, pacing: computeKpiPacing(kpi) }));
    rows.sort((a, b) => {
      const mul = sortAsc ? 1 : -1;
      if (sortBy === 'progress') return (a.pacing.actualPct - b.pacing.actualPct) * mul;
      if (sortBy === 'end') return a.kpi.endDate.localeCompare(b.kpi.endDate) * mul;
      return (a.pacing.gapPct - b.pacing.gapPct) * mul;
    });
    return rows;
  }, [activeKpis, sortBy, sortAsc]);

  const toggleSort = (col: 'progress' | 'gap' | 'end') => {
    if (sortBy === col) setSortAsc((p) => !p);
    else {
      setSortBy(col);
      setSortAsc(col === 'gap');
    }
  };

  const entityTitleFor = (entityType: 'kpi' | 'target', entityId: string) => {
    if (entityType === 'kpi') return kpis.find((k) => k.id === entityId)?.title || t.kpi;
    return targets.find((ti) => ti.id === entityId)?.title || t.target;
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">{t.navAnalytics}</h1>

      {/* Primary Chart: Actual vs Ideal */}
      <section className="rounded-3xl surface-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink">{t.pacingChartTitle}</h2>
            {selectedPacing && (
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-secondary tabular-nums">
                <PacingLabel status={selectedPacing.status} label={t[selectedPacing.status]} />
                <span aria-hidden="true">·</span>
                <span>
                  {t.actual}: {formatNumberLocale(selectedPacing.actualPct, lang, 1)}%
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {t.expected}: {formatNumberLocale(selectedPacing.expectedPct, lang, 1)}%
                </span>
                <span aria-hidden="true">·</span>
                <span className={selectedPacing.gapPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                  {t.gap}: {selectedPacing.gapPct > 0 ? '+' : ''}
                  {formatNumberLocale(selectedPacing.gapPct, lang, 1)}%
                </span>
              </div>
            )}
          </div>

          {activeKpis.length > 0 && (
            <select
              value={selectedKpi?.id || ''}
              onChange={(e) => setSelectedKpiId(e.target.value)}
              className="min-h-[40px] rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
              aria-label={t.selectMetric}
            >
              {activeKpis.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.title}
                </option>
              ))}
            </select>
          )}
        </div>

        {selectedKpi ? (
          <ActualVsIdealChart
            kpi={selectedKpi}
            lang={lang}
            expectedLabel={t.expected}
            actualLabel={t.actual}
          />
        ) : (
          <p className="py-12 text-center text-sm text-ink-muted">{t.noKpisForChart}</p>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Category Distribution */}
        <section className="lg:col-span-5 rounded-3xl surface-card p-5 sm:p-6">
          <h2 className="text-base font-semibold text-ink mb-4">{t.categoryBreakdown}</h2>
          {categoryData.length > 0 ? (
            <CategoryProgressChart
              data={categoryData}
              lang={lang}
              progressLabel={t.colProgress}
            />
          ) : (
            <p className="py-8 text-center text-sm text-ink-muted">{t.noItemsMatch}</p>
          )}
        </section>

        {/* Sortable KPI Table */}
        <section className="lg:col-span-7 rounded-3xl surface-card overflow-hidden">
          <div className="px-5 py-4 border-b border-line">
            <h2 className="text-base font-semibold text-ink">{t.performanceTable}</h2>
          </div>
          {sortedTableRows.length === 0 ? (
            <p className="p-8 text-center text-sm text-ink-muted">{t.noKpisForChart}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-xs text-ink-muted">
                    <th className="py-3 px-4 text-start font-medium">{t.colTitle}</th>
                    <th className="py-3 px-4 text-end font-medium">{t.colCurrent}</th>
                    <th className="py-3 px-4 text-end font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('progress')}
                        className="inline-flex items-center gap-1 hover:text-ink"
                      >
                        {t.colProgress}
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="py-3 px-4 text-start font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('gap')}
                        className="inline-flex items-center gap-1 hover:text-ink"
                      >
                        {t.colStatus}
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="py-3 px-4 text-end font-medium hidden sm:table-cell">
                      <button
                        type="button"
                        onClick={() => toggleSort('end')}
                        className="inline-flex items-center gap-1 hover:text-ink"
                      >
                        {t.colEnd}
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {sortedTableRows.map(({ kpi, pacing }) => (
                    <tr
                      key={kpi.id}
                      onClick={() => onCheckInKpi(kpi)}
                      className="cursor-pointer hover:bg-elevated/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-medium text-ink max-w-[180px] truncate">
                        {kpi.title}
                      </td>
                      <td className="py-3 px-4 text-end tabular-nums text-ink-secondary whitespace-nowrap">
                        {formatUnitValue(kpi.currentValue, kpi.unitType, kpi.unitLabel, lang)} /{' '}
                        {formatUnitValue(kpi.targetValue, kpi.unitType, kpi.unitLabel, lang)}
                      </td>
                      <td className="py-3 px-4 text-end tabular-nums font-semibold text-ink">
                        {formatNumberLocale(pacing.actualPct, lang, 0)}%
                      </td>
                      <td className="py-3 px-4">
                        <PacingLabel status={pacing.status} label={t[pacing.status]} />
                      </td>
                      <td className="py-3 px-4 text-end tabular-nums text-xs text-ink-muted hidden sm:table-cell whitespace-nowrap">
                        {formatDateDisplay(kpi.endDate, lang, 'short')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Recent Check-in Log History (CRUD delete) */}
      <section className="rounded-3xl surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-line">
          <h2 className="text-base font-semibold text-ink">{t.recentLogs}</h2>
        </div>
        {checkins.length === 0 ? (
          <p className="p-6 text-center text-sm text-ink-muted">{t.noLogsYet}</p>
        ) : (
          <div className="divide-y divide-line">
            {checkins.slice(0, 15).map((log) => (
              <div key={log.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-ink truncate">
                    {entityTitleFor(log.entityType, log.entityId)}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted tabular-nums">
                    <span>{formatDateDisplay(log.dateKey, lang, 'short')}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-ink-secondary">
                      {formatNumberLocale(log.value, lang, 2)}
                    </span>
                    {log.note && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[200px]">{log.note}</span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteCheckIn(log.id)}
                  className="min-h-[36px] min-w-[36px] rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-rose-600 hover:bg-rose-500/10 transition-colors shrink-0"
                  aria-label={t.delete}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
