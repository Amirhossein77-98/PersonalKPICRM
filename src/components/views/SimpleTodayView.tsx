import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeftRight,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Flame,
  HelpCircle,
  Plus,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { useGoalTree } from '../../hooks/useGoalTree';
import { usePreferences } from '../../hooks/usePreferences';
import { useWorkspace } from '../../hooks/useWorkspace';
import { formatDateDisplay, formatNumberLocale, todayDateKey } from '../../lib/calendar';
import { getGoalTreeProgress } from '../../lib/gamification';
import { getCategoryLabel } from '../../lib/i18n';
import type { Goal, TaskItem } from '../../lib/types';
import { EmptyState, ProgressRing, SkeletonList } from '../ui/Primitives';
import { TaskRow } from '../ui/TaskRow';

interface SimpleTodayViewProps {
  onNewGoal: () => void;
  onNewTask: (goalId?: string, sprintId?: string) => void;
  onEditTask: (task: TaskItem) => void;
  onOpenGoalInTree: (goalId: string) => void;
}

export const SimpleTodayView: React.FC<SimpleTodayViewProps> = ({
  onNewGoal,
  onNewTask,
  onEditTask,
  onOpenGoalInTree,
}) => {
  const { t, lang, guideDismissed, setGuideDismissed } = usePreferences();
  const { loading, loadError, retrySync, goals, categories, targets, kpis } = useWorkspace();
  const {
    sprints,
    tasks,
    treeLoading,
    stats,
    loadSampleGoalTree,
    moveOverdueToToday,
    convertLegacyTarget,
    convertLegacyKpi,
  } = useGoalTree();

  const [seeding, setSeeding] = useState(false);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [goalFilter, setGoalFilter] = useState<string>('all');
  const [showDoneToday, setShowDoneToday] = useState(true);
  const [showUpcoming, setShowUpcoming] = useState(false);
  const today = todayDateKey();

  const activeGoals = useMemo(() => goals.filter((g) => g.status !== 'archived'), [goals]);
  const activeGoalIds = useMemo(() => new Set(activeGoals.map((g) => g.id)), [activeGoals]);
  const activeSprintIds = useMemo(
    () => new Set(sprints.filter((s) => s.status !== 'archived' && activeGoalIds.has(s.goalId)).map((s) => s.id)),
    [sprints, activeGoalIds]
  );

  const legacyTargets = useMemo(() => targets.filter((x) => x.status !== 'archived'), [targets]);
  const legacyKpis = useMemo(() => kpis.filter((x) => x.status !== 'archived'), [kpis]);

  const grouped = useMemo(() => {
    const visible = tasks.filter((tk) => {
      if (tk.status === 'archived') return false;
      if (!activeSprintIds.has(tk.sprintId)) return false;
      if (goalFilter !== 'all' && tk.goalId !== goalFilter) return false;
      return true;
    });

    const overdue = visible
      .filter((tk) => !tk.completed && tk.dueDate && tk.dueDate < today)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const dueToday = visible
      .filter((tk) => !tk.completed && (!tk.dueDate || tk.dueDate === today))
      .sort((a, b) => b.xp - a.xp);
    const upcoming = visible
      .filter((tk) => !tk.completed && tk.dueDate > today)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const doneToday = visible
      .filter((tk) => tk.completed && tk.completedDate === today)
      .sort((a, b) => b.xp - a.xp);

    const todayTotal = dueToday.length + doneToday.length;
    const todayPct = todayTotal > 0 ? Math.round((doneToday.length / todayTotal) * 100) : 0;

    return { overdue, dueToday, upcoming, doneToday, todayTotal, todayPct };
  }, [tasks, activeSprintIds, goalFilter, today]);

  const getGoalTitle = (gid: string) => goals.find((g) => g.id === gid)?.title || '';
  const getSprintTitle = (sid: string) => sprints.find((s) => s.id === sid)?.title || '';
  const getGoalColor = (gid: string) => {
    const g = goals.find((x) => x.id === gid);
    const c = categories.find((cat) => cat.id === g?.categoryIds[0]);
    return c?.color || 'var(--accent-main)';
  };

  if (loading || treeLoading) {
    return (
      <div className="space-y-5">
        <div className="h-36 rounded-3xl glass-card animate-pulse" />
        <SkeletonList count={3} />
      </div>
    );
  }

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await loadSampleGoalTree();
    } finally {
      setSeeding(false);
    }
  };

  const isBrandNew =
    activeGoals.length === 0 &&
    tasks.length === 0 &&
    legacyTargets.length === 0 &&
    legacyKpis.length === 0;

  return (
    <div className="space-y-5">
      {loadError && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/12 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-amber-800 dark:text-amber-300">{t.syncErrorTitle}</div>
            <p className="mt-0.5 text-xs text-ink-secondary break-words line-clamp-2">{loadError}</p>
          </div>
          <button
            type="button"
            onClick={retrySync}
            className="min-h-[38px] px-5 rounded-full bg-amber-600 text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {t.retryLabel}
          </button>
        </div>
      )}

      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-xs font-medium text-ink-muted">{formatDateDisplay(today, lang, 'full')}</p>
            {guideDismissed && !isBrandNew && (
              <button
                type="button"
                onClick={() => setGuideDismissed(false)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted hover:text-accent transition-colors"
              >
                <HelpCircle className="h-3 w-3" />
                <span>{t.showGuide}</span>
              </button>
            )}
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-ink">{t.navToday}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onNewGoal}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-full glass-card text-xs font-semibold text-ink hover:border-accent/45 transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 text-accent" />
            <span>{t.newGoal}</span>
          </button>
          {activeGoals.length > 0 && activeSprintIds.size > 0 && (
            <button
              type="button"
              onClick={() => onNewTask(goalFilter !== 'all' ? goalFilter : undefined)}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-5 rounded-full bg-accent text-on-accent text-xs font-semibold hover:bg-accent-hover shadow-sm transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.newTask}</span>
            </button>
          )}
        </div>
      </div>

      {/* Dismissible 3-Step Micro Guide Bar */}
      {!guideDismissed && (
        <div className="rounded-full glass-card px-4 py-2 flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-ink-secondary">
            <span className="text-ink-muted">{t.howItWorksTitle}:</span>
            <span>{t.step1Short}</span>
            <span aria-hidden="true" className="text-ink-muted">→</span>
            <span>{t.step2Short}</span>
            <span aria-hidden="true" className="text-ink-muted">→</span>
            <span className="text-accent">{t.step3Short}</span>
          </div>
          <button
            type="button"
            onClick={() => setGuideDismissed(true)}
            aria-label={t.hideGuide}
            className="h-7 w-7 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-elevated shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Legacy Targets/KPIs 1-Tap Conversion Card */}
      {(legacyTargets.length > 0 || legacyKpis.length > 0) && (
        <section className="rounded-3xl border border-amber-500/35 bg-amber-500/10 p-5 space-y-3">
          <div className="flex items-start gap-2.5">
            <ArrowLeftRight className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-ink">{t.legacyBannerTitle}</h2>
              <p className="mt-0.5 text-xs text-ink-secondary">{t.legacyBannerDesc}</p>
            </div>
          </div>
          <div className="space-y-2">
            {legacyTargets.map((item) => (
              <div
                key={`lt_${item.id}`}
                className="flex items-center justify-between gap-3 rounded-full bg-surface/85 border border-line px-4 py-2"
              >
                <span className="text-xs font-semibold text-ink truncate">{item.title}</span>
                <button
                  type="button"
                  disabled={convertingId === item.id}
                  onClick={() => {
                    setConvertingId(item.id);
                    void convertLegacyTarget(item).finally(() => setConvertingId(null));
                  }}
                  className="min-h-[32px] px-3.5 rounded-full bg-accent text-on-accent text-[11px] font-semibold hover:bg-accent-hover disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {t.convertToSimple}
                </button>
              </div>
            ))}
            {legacyKpis.map((item) => (
              <div
                key={`lk_${item.id}`}
                className="flex items-center justify-between gap-3 rounded-full bg-surface/85 border border-line px-4 py-2"
              >
                <span className="text-xs font-semibold text-ink truncate">{item.title}</span>
                <button
                  type="button"
                  disabled={convertingId === item.id}
                  onClick={() => {
                    setConvertingId(item.id);
                    void convertLegacyKpi(item).finally(() => setConvertingId(null));
                  }}
                  className="min-h-[32px] px-3.5 rounded-full bg-accent text-on-accent text-[11px] font-semibold hover:bg-accent-hover disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {t.convertToSimple}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {isBrandNew ? (
        <EmptyState
          title={t.emptySimpleTitle}
          description={t.emptySimpleDesc}
          primaryLabel={t.newGoal}
          onPrimary={onNewGoal}
          secondaryLabel={seeding ? t.loadingSample : t.loadSimpleSample}
          onSecondary={() => void handleSeed()}
          lang={lang}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Primary Column: Smart Time-Grouped Tasks */}
          <div className="lg:col-span-8 space-y-5 min-w-0">
            {/* Goal Quick Filter Pills */}
            {activeGoals.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => setGoalFilter('all')}
                  className={`min-h-[34px] px-3.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    goalFilter === 'all' ? 'bg-ink text-canvas' : 'glass-card text-ink-secondary hover:bg-elevated'
                  }`}
                >
                  {t.quickFilterGoalAll}
                </button>
                {activeGoals.map((g) => {
                  const active = goalFilter === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGoalFilter(g.id)}
                      className={`min-h-[34px] px-3.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 max-w-[180px] truncate ${
                        active ? 'bg-accent text-on-accent' : 'glass-card text-ink-secondary hover:bg-elevated'
                      }`}
                    >
                      {g.title}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Overdue Section */}
            {grouped.overdue.length > 0 && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
                    <h2 className="text-sm font-bold text-rose-600 dark:text-rose-400">
                      {t.overdueTitle}
                    </h2>
                    <span className="text-xs font-semibold text-ink-muted tabular-nums">
                      ({formatNumberLocale(grouped.overdue.length, lang, 0)})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void moveOverdueToToday(grouped.overdue)}
                    className="min-h-[30px] px-3 rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 text-[11px] font-semibold hover:bg-rose-500/20 transition-colors whitespace-nowrap"
                  >
                    {t.moveAllToToday}
                  </button>
                </div>
                <div className="space-y-2">
                  {grouped.overdue.map((tk) => (
                    <TaskRow
                      key={tk.id}
                      task={tk}
                      subtitle={[getGoalTitle(tk.goalId), getSprintTitle(tk.sprintId)].filter(Boolean).join(' · ')}
                      accentColor="#EF4444"
                      onEdit={onEditTask}
                      showDueDate
                      showPostpone
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Today Section */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-ink">{t.todaySectionTitle}</h2>
                  <span className="text-xs font-semibold text-ink-muted tabular-nums">
                    ({formatNumberLocale(grouped.dueToday.length, lang, 0)})
                  </span>
                </div>
                <span className="text-xs font-semibold text-ink-muted tabular-nums">
                  {formatNumberLocale(grouped.doneToday.length, lang, 0)} {t.doneToday}
                </span>
              </div>

              {grouped.dueToday.length === 0 ? (
                <div className="rounded-3xl glass-card p-6 text-center space-y-2.5">
                  {grouped.doneToday.length > 0 ? (
                    <div className="inline-flex items-center justify-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-sm">
                      <CheckCircle2 className="h-5 w-5" />
                      <span>{t.allTasksDoneTitle}</span>
                      <Sparkles className="h-4 w-4" />
                    </div>
                  ) : (
                    <>
                      <p className="text-sm font-semibold text-ink">{t.noTasksTodayTitle}</p>
                      <p className="text-xs text-ink-muted">{t.noTasksTodayDesc}</p>
                    </>
                  )}
                  <div className="pt-1 flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        activeGoals.length === 0 || activeSprintIds.size === 0
                          ? onNewGoal()
                          : onNewTask(goalFilter !== 'all' ? goalFilter : undefined)
                      }
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-5 rounded-full bg-accent text-on-accent text-xs font-semibold"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{activeGoals.length === 0 ? t.newGoal : t.newTask}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {grouped.dueToday.map((tk) => (
                    <TaskRow
                      key={tk.id}
                      task={tk}
                      subtitle={[getGoalTitle(tk.goalId), getSprintTitle(tk.sprintId)].filter(Boolean).join(' · ')}
                      accentColor={getGoalColor(tk.goalId)}
                      onEdit={onEditTask}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Collapsible Done Today Section */}
            {grouped.doneToday.length > 0 && (
              <section className="space-y-2">
                <button
                  type="button"
                  onClick={() => setShowDoneToday((p) => !p)}
                  className="w-full flex items-center justify-between gap-2 px-1 py-1 text-start"
                >
                  <span className="inline-flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{t.doneTodayTitle}</span>
                    <span className="text-ink-muted tabular-nums">
                      ({formatNumberLocale(grouped.doneToday.length, lang, 0)})
                    </span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-ink-muted transition-transform ${showDoneToday ? 'rotate-180' : ''}`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {showDoneToday && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.18 }}
                      className="overflow-hidden space-y-2"
                    >
                      {grouped.doneToday.map((tk) => (
                        <TaskRow
                          key={tk.id}
                          task={tk}
                          subtitle={[getGoalTitle(tk.goalId), getSprintTitle(tk.sprintId)].filter(Boolean).join(' · ')}
                          accentColor="#10B981"
                          onEdit={onEditTask}
                        />
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            )}

            {/* Collapsible Upcoming Section (collapsed by default!) */}
            {grouped.upcoming.length > 0 && (
              <section className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowUpcoming((p) => !p)}
                  className="w-full rounded-full glass-card px-4 py-2.5 flex items-center justify-between gap-2 hover:border-accent/40 transition-colors"
                >
                  <span className="inline-flex items-center gap-2 text-xs font-bold text-ink-secondary">
                    <CalendarClock className="h-4 w-4 text-accent" />
                    <span>{t.upcomingSectionTitle}</span>
                    <span className="text-ink-muted tabular-nums">
                      ({formatNumberLocale(grouped.upcoming.length, lang, 0)})
                    </span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-ink-muted transition-transform ${showUpcoming ? 'rotate-180' : ''}`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {showUpcoming && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.18 }}
                      className="overflow-hidden space-y-2"
                    >
                      {grouped.upcoming.slice(0, 20).map((tk) => (
                        <TaskRow
                          key={tk.id}
                          task={tk}
                          subtitle={[getGoalTitle(tk.goalId), getSprintTitle(tk.sprintId)].filter(Boolean).join(' · ')}
                          accentColor={getGoalColor(tk.goalId)}
                          onEdit={onEditTask}
                          showDueDate
                        />
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            )}
          </div>

          {/* Secondary Column: Today Progress Ring, XP Level & Active Goals */}
          <aside className="lg:col-span-4 space-y-4 min-w-0 lg:sticky lg:top-6">
            {/* Today's Ring + Level Hero Card */}
            <section className="rounded-3xl glass-card p-5 space-y-4">
              <div className="flex items-center gap-4">
                <ProgressRing
                  value={grouped.todayTotal > 0 ? grouped.todayPct : stats.level.progressPct}
                  size={74}
                  strokeWidth={6}
                  color={grouped.todayPct === 100 && grouped.todayTotal > 0 ? '#10B981' : 'var(--accent-main)'}
                >
                  <div className="text-center leading-tight">
                    <div className="text-sm font-extrabold text-ink tabular-nums">
                      {formatNumberLocale(grouped.todayTotal > 0 ? grouped.todayPct : stats.level.progressPct, lang, 0)}%
                    </div>
                  </div>
                </ProgressRing>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-xs font-semibold text-ink-muted">{t.todayProgressLabel}</div>
                  <div className="text-lg font-extrabold text-ink tabular-nums">
                    {formatNumberLocale(grouped.doneToday.length, lang, 0)} /{' '}
                    {formatNumberLocale(grouped.todayTotal, lang, 0)}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-ink-secondary tabular-nums">
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                      <Flame className="h-3.5 w-3.5" />
                      {formatNumberLocale(stats.streak, lang, 0)} {t.days}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-accent">
                      <Trophy className="h-3.5 w-3.5" />
                      {t.levelLabel} {formatNumberLocale(stats.level.level, lang, 0)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-line space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-ink-secondary tabular-nums">
                    {formatNumberLocale(stats.totalXp, lang, 0)} {t.xpLabel}
                  </span>
                  <span className="text-ink-muted tabular-nums">
                    {formatNumberLocale(stats.level.currentLevelXp, lang, 0)} /{' '}
                    {formatNumberLocale(stats.level.nextLevelXp, lang, 0)}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-elevated overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-[width] duration-300"
                    style={{ width: `${stats.level.progressPct}%` }}
                  />
                </div>
              </div>
            </section>

            {/* Active Goals Compact List */}
            {activeGoals.length > 0 && (
              <section className="rounded-3xl glass-card p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 px-1">
                  <h2 className="text-sm font-bold text-ink">{t.activeGoalsStrip}</h2>
                  <button
                    type="button"
                    onClick={onNewGoal}
                    className="text-xs font-semibold text-accent hover:opacity-80 inline-flex items-center gap-1"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t.newGoal}</span>
                  </button>
                </div>
                <div className="space-y-2">
                  {activeGoals.map((goal: Goal) => {
                    const prog = getGoalTreeProgress(goal, sprints, tasks);
                    const cat = categories.find((c) => c.id === goal.categoryIds[0]);
                    return (
                      <button
                        key={goal.id}
                        type="button"
                        onClick={() => onOpenGoalInTree(goal.id)}
                        className="w-full rounded-2xl bg-elevated/50 hover:bg-elevated p-3 text-start flex items-center gap-3 transition-colors"
                      >
                        <ProgressRing
                          value={prog.pct}
                          size={44}
                          strokeWidth={4.5}
                          color={prog.isComplete ? '#10B981' : cat?.color || 'var(--accent-main)'}
                        >
                          <span className="text-[10px] font-bold tabular-nums text-ink">
                            {formatNumberLocale(prog.pct, lang, 0)}%
                          </span>
                        </ProgressRing>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-ink truncate">{goal.title}</div>
                          <div className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                            {cat ? `${getCategoryLabel(cat, lang)} · ` : ''}
                            {formatNumberLocale(prog.taskDone, lang, 0)}/{formatNumberLocale(prog.taskTotal, lang, 0)} {t.task}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
          </aside>
        </div>
      )}
    </div>
  );
};
