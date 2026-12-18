import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Flame, Pencil, Plus, TrendingDown, TrendingUp } from 'lucide-react';
import { usePreferences } from '../../hooks/usePreferences';
import { useWorkspace } from '../../hooks/useWorkspace';
import {
  computeGoalProgress,
  computeKpiPacing,
  computeTargetProgress,
  formatUnitValue,
  getPacingColor,
} from '../../lib/analytics';
import {
  formatDateDisplay,
  formatNumberLocale,
  getDateStripForLang,
  todayDateKey,
} from '../../lib/calendar';
import { getCategoryLabel } from '../../lib/i18n';
import type { Goal, KPI, TargetItem } from '../../lib/types';
import {
  CategoryIcon,
  EmptyState,
  PacingLabel,
  ProgressRing,
  SkeletonList,
} from '../ui/Primitives';

interface TodayViewProps {
  onOpenCheckInKpi: (kpi: KPI) => void;
  onOpenCheckInTarget: (target: TargetItem) => void;
  onEditGoal: (goal: Goal) => void;
  onEditKpi: (kpi: KPI) => void;
  onEditTarget: (target: TargetItem) => void;
  onCreateFirst: () => void;
  onQuickCreate: (kind: 'goal' | 'kpi' | 'target' | 'link') => void;
  onOpenAnalytics: (kpiId?: string) => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  onOpenCheckInKpi,
  onOpenCheckInTarget,
  onEditGoal,
  onEditKpi,
  onEditTarget,
  onCreateFirst,
  onQuickCreate,
  onOpenAnalytics,
}) => {
  const { t, lang } = usePreferences();
  const { loading, loadError, retrySync, categories, goals, targets, kpis, links, toggleTargetDate, loadSampleData } =
    useWorkspace();
  const [selectedDate, setSelectedDate] = useState(todayDateKey());
  const [seeding, setSeeding] = useState(false);

  const dateStrip = useMemo(() => getDateStripForLang(lang, 5, 1), [lang]);

  const activeGoals = useMemo(() => goals.filter((g) => g.status !== 'archived'), [goals]);
  const activeTargets = useMemo(() => targets.filter((ti) => ti.status !== 'archived'), [targets]);
  const activeKpis = useMemo(() => kpis.filter((k) => k.status !== 'archived'), [kpis]);

  const overallSummary = useMemo(() => {
    const scores: number[] = [
      ...activeGoals.map((g) => computeGoalProgress(g, kpis, targets, links).actualPct),
      ...activeKpis.map((k) => computeKpiPacing(k).actualPct),
      ...activeTargets.map((ti) => computeTargetProgress(ti).actualPct),
    ];
    const avg = scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : 0;
    const aheadCount = activeKpis.filter((k) => {
      const s = computeKpiPacing(k).status;
      return s === 'ahead' || s === 'completed';
    }).length;
    const attentionItems = [
      ...activeKpis
        .map((k) => ({ kind: 'kpi' as const, item: k, pacing: computeKpiPacing(k) }))
        .filter((x) => x.pacing.status === 'behind' || x.pacing.status === 'attention'),
      ...activeGoals
        .map((g) => ({ kind: 'goal' as const, item: g, pacing: computeGoalProgress(g, kpis, targets, links) }))
        .filter((x) => x.pacing.status === 'behind' || x.pacing.status === 'attention'),
    ];
    return { avg, aheadCount, attentionItems, totalCount: scores.length };
  }, [activeGoals, activeKpis, activeTargets, kpis, targets, links]);

  const getCategory = (id: string) => categories.find((c) => c.id === id);

  const handleLoadSample = async () => {
    setSeeding(true);
    try {
      await loadSampleData();
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-36 rounded-3xl surface-card animate-pulse" />
        <SkeletonList count={4} />
      </div>
    );
  }

  const isEmpty = activeGoals.length === 0 && activeTargets.length === 0 && activeKpis.length === 0;

  return (
    <div className="space-y-6">
      {loadError && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-amber-800 dark:text-amber-300">
              {t.syncErrorTitle}
            </div>
            <p className="mt-0.5 text-xs text-ink-secondary break-words line-clamp-2">
              {loadError}
            </p>
          </div>
          <button
            type="button"
            onClick={retrySync}
            className="min-h-[38px] px-4 rounded-full bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 whitespace-nowrap shrink-0"
          >
            {t.retryLabel}
          </button>
        </div>
      )}
      {/* Date & Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-ink-muted">
            {formatDateDisplay(selectedDate, lang, 'full')}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            {t.navToday}
          </h1>
        </div>

        {/* Horizontal Interactive Date Pill Scroller */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {dateStrip.map((d) => {
            const active = d.dateKey === selectedDate;
            return (
              <button
                key={d.dateKey}
                type="button"
                onClick={() => setSelectedDate(d.dateKey)}
                className={`min-w-[46px] min-h-[56px] px-2.5 rounded-full flex flex-col items-center justify-center gap-0.5 transition-all shrink-0 ${
                  active
                    ? 'bg-accent text-on-accent shadow-md'
                    : d.isToday
                      ? 'bg-accent-soft text-accent border border-accent/25'
                      : 'surface-card text-ink-secondary hover:bg-elevated'
                }`}
              >
                <span className="text-[10px] font-medium opacity-80">{d.weekday}</span>
                <span className="text-sm font-bold tabular-nums">{d.dayNum}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* User-Friendly Quick Create Pill Bar */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
        <span className="text-[11px] font-semibold text-ink-muted whitespace-nowrap shrink-0 pe-1">
          {t.quickStartBar}:
        </span>
        {(
          [
            { kind: 'goal' as const, label: t.addGoal },
            { kind: 'kpi' as const, label: t.addKpi },
            { kind: 'target' as const, label: t.addTarget },
            { kind: 'link' as const, label: t.addLink },
          ] as const
        ).map((item) => (
          <button
            key={item.kind}
            type="button"
            onClick={() => onQuickCreate(item.kind)}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-4 rounded-full glass-card text-xs font-semibold text-ink hover:border-accent/40 hover:text-accent active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5 text-accent" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {isEmpty ? (
        <EmptyState
          title={t.emptyWorkspaceTitle}
          description={t.emptyWorkspaceDesc}
          primaryLabel={t.createFirst}
          onPrimary={onCreateFirst}
          secondaryLabel={seeding ? t.loadingSample : t.loadSample}
          onSecondary={() => void handleLoadSample()}
          lang={lang}
        />
      ) : (
        <>
          {/* Hero Summary Banner */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-3xl glass-card p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6"
          >
            <div className="flex items-center gap-5">
              <ProgressRing value={overallSummary.avg} size={86} strokeWidth={7}>
                <span className="text-xl font-bold tabular-nums text-ink">
                  {formatNumberLocale(overallSummary.avg, lang, 0)}%
                </span>
              </ProgressRing>
              <div>
                <h2 className="text-lg font-semibold text-ink">{t.overallProgress}</h2>
                <p className="mt-1 text-sm text-ink-secondary tabular-nums">
                  {formatNumberLocale(overallSummary.totalCount, lang, 0)} {t.activeItems}
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {formatNumberLocale(links.length, lang, 0)} {t.linkedCount}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 sm:gap-8 pt-4 md:pt-0 border-t md:border-t-0 border-line">
              <div>
                <div className="text-xs text-ink-muted">{t.goals}</div>
                <div className="mt-1 text-xl font-bold tabular-nums text-ink">
                  {formatNumberLocale(activeGoals.length, lang, 0)}
                </div>
              </div>
              <div>
                <div className="text-xs text-ink-muted">{t.kpis}</div>
                <div className="mt-1 text-xl font-bold tabular-nums text-ink">
                  {formatNumberLocale(activeKpis.length, lang, 0)}
                </div>
              </div>
              <div>
                <div className="text-xs text-ink-muted">{t.ahead}</div>
                <div className="mt-1 text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatNumberLocale(overallSummary.aheadCount, lang, 0)}
                </div>
              </div>
            </div>
          </motion.section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left / Primary: Daily & Weekly Recurring Targets */}
            <section className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-ink">{t.dueTodaySection}</h2>
                  <p className="text-xs text-ink-muted">{t.targetShortHint}</p>
                </div>
                <span className="text-xs text-ink-muted tabular-nums">
                  {formatNumberLocale(activeTargets.length, lang, 0)}
                </span>
              </div>

              {activeTargets.length === 0 ? (
                <div className="rounded-2xl surface-card p-5 text-sm text-ink-muted">
                  {t.noItemsMatch}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activeTargets.map((target) => {
                    const done = target.completedDates.includes(selectedDate);
                    const cat = getCategory(target.categoryIds[0]);
                    return (
                      <div
                        key={target.id}
                        className="rounded-2xl surface-card p-3.5 flex items-center gap-3 transition-colors hover:bg-elevated/40"
                      >
                        <button
                          type="button"
                          onClick={() => void toggleTargetDate(target.id, selectedDate)}
                          aria-label={done ? t.doneToday : t.markDone}
                          className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center transition-all shrink-0 active:scale-95 ${
                            done
                              ? 'bg-emerald-500 text-white shadow-sm'
                              : 'border border-line bg-elevated/60 text-ink-muted hover:border-accent hover:text-accent'
                          }`}
                        >
                          <Check className="h-5 w-5" />
                        </button>
                        <div
                          className="flex-1 min-w-0 cursor-pointer"
                          onClick={() => onEditTarget(target)}
                        >
                          <div
                            className={`text-sm font-medium truncate ${
                              done ? 'line-through text-ink-muted' : 'text-ink'
                            }`}
                          >
                            {target.title}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                            <span>{t[target.recurrence]}</span>
                            {cat && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span style={{ color: cat.color }}>{getCategoryLabel(cat, lang)}</span>
                              </>
                            )}
                            {target.streak > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400 tabular-nums">
                                  <Flame className="h-3 w-3" />
                                  {formatNumberLocale(target.streak, lang, 0)} {t.days}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        {target.recurrence === 'once' && (
                          <button
                            type="button"
                            onClick={() => onOpenCheckInTarget(target)}
                            className="min-h-[36px] px-3.5 rounded-full text-xs font-semibold text-accent bg-accent-soft hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                          >
                            {t.logValue}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Right / Main: Priority KPIs with instant check-in */}
            <section className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-ink">{t.priorityKpis}</h2>
                  <p className="text-xs text-ink-muted">{t.kpiShortHint}</p>
                </div>
                <span className="text-xs text-ink-muted tabular-nums">
                  {formatNumberLocale(activeKpis.length, lang, 0)}
                </span>
              </div>

              {activeKpis.length === 0 ? (
                <div className="rounded-2xl surface-card p-5 text-sm text-ink-muted">
                  {t.noKpisForChart}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeKpis.map((kpi) => {
                    const pacing = computeKpiPacing(kpi);
                    const cat = getCategory(kpi.categoryIds[0]);
                    const pColor = getPacingColor(pacing.status);
                    return (
                      <div
                        key={kpi.id}
                        className="rounded-2xl surface-card p-4 flex flex-col justify-between gap-3 transition-colors hover:bg-elevated/35"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                              {cat && <CategoryIcon name={cat.icon} className="h-3.5 w-3.5 shrink-0" color={cat.color} />}
                              <span className="truncate">
                                {cat ? getCategoryLabel(cat, lang) : ''}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {pacing.daysLeft > 0
                                  ? `${formatNumberLocale(pacing.daysLeft, lang, 0)} ${t.daysLeft}`
                                  : pacing.daysLeft === 0
                                    ? t.dueToday
                                    : t.overdue}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenAnalytics(kpi.id)}
                              className="mt-1 text-start text-sm font-semibold text-ink hover:text-accent transition-colors line-clamp-1"
                            >
                              {kpi.title}
                            </button>
                          </div>
                          <ProgressRing value={pacing.actualPct} size={48} strokeWidth={4.5} color={pColor}>
                            <span className="text-[11px] font-bold tabular-nums text-ink">
                              {formatNumberLocale(pacing.actualPct, lang, 0)}%
                            </span>
                          </ProgressRing>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-baseline justify-between gap-2 tabular-nums">
                            <span className="text-base font-bold text-ink">
                              {formatUnitValue(kpi.currentValue, kpi.unitType, kpi.unitLabel, lang)}
                            </span>
                            <span className="text-xs text-ink-muted inline-flex items-center gap-1">
                              {kpi.direction === 'decrease' ? (
                                <TrendingDown className="h-3 w-3" />
                              ) : (
                                <TrendingUp className="h-3 w-3" />
                              )}
                              {formatUnitValue(kpi.targetValue, kpi.unitType, kpi.unitLabel, lang)}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-elevated overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{ width: `${pacing.actualPct}%`, backgroundColor: pColor }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <PacingLabel status={pacing.status} label={t[pacing.status]} />
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditKpi(kpi)}
                              className="min-h-[36px] min-w-[36px] rounded-full inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-elevated transition-colors"
                              aria-label={t.edit}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenCheckInKpi(kpi)}
                              className="min-h-[36px] inline-flex items-center gap-1 px-3.5 rounded-full bg-accent-soft text-accent text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>{t.logValue}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Needs Attention Section */}
          {overallSummary.attentionItems.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-ink">{t.needsAttention}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {overallSummary.attentionItems.slice(0, 3).map(({ kind, item, pacing }) => (
                  <button
                    key={`${kind}:${item.id}`}
                    type="button"
                    onClick={() =>
                      kind === 'kpi' ? onOpenCheckInKpi(item as KPI) : onEditGoal(item as Goal)
                    }
                    className="rounded-2xl surface-card p-4 text-start hover:bg-elevated/45 transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs text-ink-muted">
                        {kind === 'kpi' ? t.kpi : t.goal}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="tabular-nums text-amber-600 dark:text-amber-400">
                          {formatNumberLocale(pacing.gapPct, lang, 1)}%
                        </span>
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-ink truncate">
                        {item.title}
                      </div>
                    </div>
                    <PacingLabel status={pacing.status} label={t[pacing.status]} />
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
