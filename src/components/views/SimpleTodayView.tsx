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
import { hapticTick, SPRING_BOUNCE, SPRING_SNAPPY } from '../../lib/amMotion';
import { addDays, formatDateDisplay, formatNumberLocale, todayDateKey } from '../../lib/calendar';
import { getGoalTreeProgress } from '../../lib/gamification';
import { getCategoryLabel } from '../../lib/i18n';
import type { Goal, TaskItem } from '../../lib/types';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { InteractiveOrbitCard } from '../ui/InteractiveOrbitCard';
import { OrbitBloom } from '../ui/OrbitBloom';
import { CategoryIcon, EmptyState, SkeletonList } from '../ui/Primitives';
import { TaskRow } from '../ui/TaskRow';

type ScopeMode = 'today' | 'week' | 'month';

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

  const [scope, setScope] = useState<ScopeMode>('today');
  const [seeding, setSeeding] = useState(false);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [goalFilter, setGoalFilter] = useState<string>('all');
  const [showDoneToday, setShowDoneToday] = useState(true);
  const [showUpcoming, setShowUpcoming] = useState(false);

  const today = todayDateKey();
  const weekEnd = addDays(today, 6);
  const monthEnd = addDays(today, 29);

  const activeGoals = useMemo(() => goals.filter((g) => g.status !== 'archived'), [goals]);
  const activeGoalIds = useMemo(() => new Set(activeGoals.map((g) => g.id)), [activeGoals]);
  const activeSprintIds = useMemo(
    () =>
      new Set(
        sprints
          .filter((s) => s.status !== 'archived' && activeGoalIds.has(s.goalId))
          .map((s) => s.id)
      ),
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

    const scopeEnd = scope === 'today' ? today : scope === 'week' ? weekEnd : monthEnd;
    const scopeStart = scope === 'today' ? today : scope === 'week' ? addDays(today, -6) : addDays(today, -29);

    const overdue = visible
      .filter((tk) => !tk.completed && tk.dueDate && tk.dueDate < today)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    const dueInScope = visible
      .filter((tk) => {
        if (tk.completed) return false;
        if (!tk.dueDate) return scope === 'today';
        return tk.dueDate >= today && tk.dueDate <= scopeEnd;
      })
      .sort((a, b) => (a.dueDate || today).localeCompare(b.dueDate || today) || b.xp - a.xp);

    const doneInScope = visible
      .filter((tk) => {
        if (!tk.completed) return false;
        if (scope === 'today') return tk.completedDate === today;
        return Boolean(tk.completedDate) && tk.completedDate >= scopeStart && tk.completedDate <= today;
      })
      .sort((a, b) => b.xp - a.xp);

    const upcoming = visible
      .filter((tk) => !tk.completed && tk.dueDate > scopeEnd)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    const scopeTotal = dueInScope.length + doneInScope.length;
    const scopePct = scopeTotal > 0 ? Math.round((doneInScope.length / scopeTotal) * 100) : 0;
    const remaining = dueInScope.length;

    return { overdue, dueInScope, doneInScope, upcoming, scopeTotal, scopePct, remaining };
  }, [tasks, activeSprintIds, goalFilter, scope, today, weekEnd, monthEnd]);

  const getGoalTitle = (gid: string) => goals.find((g) => g.id === gid)?.title || '';
  const getSprintTitle = (sid: string) => sprints.find((s) => s.id === sid)?.title || '';
  const getGoalColor = (gid: string) => {
    const g = goals.find((x) => x.id === gid);
    const c = categories.find((cat) => cat.id === g?.categoryIds[0]);
    return c?.color || 'var(--am-action)';
  };

  if (loading || treeLoading) {
    return (
      <div className="space-y-6">
        <div className="h-56 rounded-[32px] surface-card animate-pulse" />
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

  const scopeLabels: Record<ScopeMode, string> = {
    today: lang === 'fa' ? 'امروز' : 'Today',
    week: lang === 'fa' ? 'هفته' : 'Week',
    month: lang === 'fa' ? 'ماه' : 'Month',
  };

  const interpretationText =
    grouped.scopeTotal === 0
      ? lang === 'fa'
        ? 'هنوز تسکی برای این بازه ثبت نشده است.'
        : 'No tasks scheduled in this window yet.'
      : grouped.remaining === 0
        ? lang === 'fa'
          ? 'همهٔ تسک‌های این بازه تکمیل شد.'
          : 'All tasks in this window are complete.'
        : lang === 'fa'
          ? `${formatNumberLocale(grouped.remaining, lang, 0)} تسک تا هدف این بازه مانده است.`
          : `${formatNumberLocale(grouped.remaining, lang, 0)} tasks left to reach this target.`;

  return (
    <div className="space-y-6">
      {loadError && (
        <div className="rounded-[24px] border border-[var(--am-terracotta)]/40 bg-[var(--am-peach)]/45 dark:bg-[var(--am-peach)]/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-ink">{t.syncErrorTitle}</div>
            <p className="mt-0.5 text-xs text-ink-secondary break-words line-clamp-2">{loadError}</p>
          </div>
          <button
            type="button"
            onClick={retrySync}
            className="am-press min-h-[40px] px-5 rounded-full bg-[var(--am-terracotta)] text-white text-xs font-bold whitespace-nowrap shrink-0"
          >
            {t.retryLabel}
          </button>
        </div>
      )}

      {/* AMDesignPro §3 Toolbar: Title + Scope Segmented Control (pale backing + persistent underline) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[1.9rem] font-extrabold tracking-tight text-ink leading-tight">
            {scopeLabels[scope]}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span>{formatDateDisplay(today, lang, 'full')}</span>
            {guideDismissed && !isBrandNew && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setGuideDismissed(false)}
                  className="inline-flex items-center gap-1 font-semibold text-accent hover:opacity-80"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>{t.showGuide}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Scope Segmented Control with gliding pale backing + persistent underline (worked-examples §3) */}
        {!isBrandNew && (
          <div
            role="tablist"
            aria-label={t.todayProgressLabel}
            className="self-start sm:self-auto inline-flex items-center gap-1 p-1 rounded-full bg-elevated/90 border border-line"
          >
            {(['today', 'week', 'month'] as ScopeMode[]).map((mode) => {
              const active = scope === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    hapticTick(6);
                    setScope(mode);
                  }}
                  className={`am-press relative min-h-[38px] px-5 rounded-full text-xs whitespace-nowrap ${
                    active ? 'font-extrabold text-accent' : 'font-semibold text-ink-secondary hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="todayScopeGlide"
                      className="absolute inset-0 rounded-full bg-surface border border-line shadow-xs"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                  <span
                    className={`relative z-10 ${
                      active ? 'underline underline-offset-[5px] decoration-2' : ''
                    }`}
                  >
                    {scopeLabels[mode]}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Dismissible 3-Step Micro Guide Bar */}
      {!guideDismissed && (
        <div className="rounded-full surface-card px-4 py-2 flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-ink-secondary">
            <span className="text-ink-muted">{t.howItWorksTitle}:</span>
            <span>{t.step1Short}</span>
            <span aria-hidden="true" className="text-ink-muted">→</span>
            <span>{t.step2Short}</span>
            <span aria-hidden="true" className="text-ink-muted">→</span>
            <span className="text-accent font-bold">{t.step3Short}</span>
          </div>
          <button
            type="button"
            onClick={() => setGuideDismissed(true)}
            aria-label={t.hideGuide}
            className="am-press h-7 w-7 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-elevated shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Legacy Targets/KPIs 1-Tap Conversion */}
      {(legacyTargets.length > 0 || legacyKpis.length > 0) && (
        <section className="rounded-[28px] border border-[var(--am-terracotta)]/35 bg-[var(--am-peach)]/35 p-5 space-y-3">
          <div className="flex items-start gap-2.5">
            <ArrowLeftRight className="h-5 w-5 text-[var(--am-terracotta)] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-ink">{t.legacyBannerTitle}</h2>
              <p className="mt-0.5 text-xs text-ink-secondary">{t.legacyBannerDesc}</p>
            </div>
          </div>
          <div className="space-y-2">
            {legacyTargets.map((item) => (
              <div
                key={`lt_${item.id}`}
                className="flex items-center justify-between gap-3 rounded-full bg-surface border border-line px-4 py-2"
              >
                <span className="text-xs font-semibold text-ink truncate">{item.title}</span>
                <button
                  type="button"
                  disabled={convertingId === item.id}
                  onClick={() => {
                    setConvertingId(item.id);
                    void convertLegacyTarget(item).finally(() => setConvertingId(null));
                  }}
                  className="am-press min-h-[34px] px-4 rounded-full bg-accent text-on-accent text-[11px] font-bold disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {t.convertToSimple}
                </button>
              </div>
            ))}
            {legacyKpis.map((item) => (
              <div
                key={`lk_${item.id}`}
                className="flex items-center justify-between gap-3 rounded-full bg-surface border border-line px-4 py-2"
              >
                <span className="text-xs font-semibold text-ink truncate">{item.title}</span>
                <button
                  type="button"
                  disabled={convertingId === item.id}
                  onClick={() => {
                    setConvertingId(item.id);
                    void convertLegacyKpi(item).finally(() => setConvertingId(null));
                  }}
                  className="am-press min-h-[34px] px-4 rounded-full bg-accent text-on-accent text-[11px] font-bold disabled:opacity-60 whitespace-nowrap shrink-0"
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
        <>
          {/* Interactive AMDesignPro Liquid Orbit Hero with pointer-tracking spotlight */}
          <InteractiveOrbitCard className="rounded-[32px] p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="space-y-3.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold text-white/80">
                  <span>{t.todayProgressLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#a3d6ff]">
                    <AnimatedNumber value={grouped.scopePct} lang={lang} />%
                  </span>
                </div>

                {/* Answer (Rolling Dominant Number) */}
                <div>
                  <strong className="text-4xl sm:text-[2.75rem] font-extrabold tracking-tight leading-none tabular-nums text-white inline-flex items-baseline gap-1.5">
                    <AnimatedNumber value={grouped.doneInScope.length} lang={lang} />
                    <span className="text-white/55 font-semibold">/</span>
                    <AnimatedNumber value={grouped.scopeTotal} lang={lang} />
                  </strong>
                  {/* Interpretation */}
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={`${scope}-${grouped.remaining}-${grouped.scopeTotal}`}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18 }}
                      className="mt-2 text-sm font-medium text-white/82"
                    >
                      {interpretationText}
                    </motion.p>
                  </AnimatePresence>
                </div>

                {/* Goal Filter Capsule Strip with Gliding Active Highlight */}
                {activeGoals.length > 1 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 max-w-full">
                    <button
                      type="button"
                      onClick={() => {
                        hapticTick(6);
                        setGoalFilter('all');
                      }}
                      className={`relative min-h-[36px] px-4 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                        goalFilter === 'all'
                          ? 'text-[#0c2659]'
                          : 'am-orbit-glass text-white/90 hover:bg-white/20'
                      }`}
                    >
                      {goalFilter === 'all' && (
                        <motion.span
                          layoutId="todayGoalFilterGlide"
                          className="absolute inset-0 rounded-full am-orbit-glass-active"
                          transition={SPRING_SNAPPY}
                        />
                      )}
                      <span className="relative z-10">{t.quickFilterGoalAll}</span>
                    </button>
                    {activeGoals.map((g) => {
                      const active = goalFilter === g.id;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => {
                            hapticTick(6);
                            setGoalFilter(g.id);
                          }}
                          className={`relative min-h-[36px] px-4 rounded-full text-xs font-bold whitespace-nowrap shrink-0 max-w-[180px] truncate transition-colors ${
                            active
                              ? 'text-[#0c2659]'
                              : 'am-orbit-glass text-white/90 hover:bg-white/20'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="todayGoalFilterGlide"
                              className="absolute inset-0 rounded-full am-orbit-glass-active"
                              transition={SPRING_SNAPPY}
                            />
                          )}
                          <span className="relative z-10">{g.title}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Decisive Action Row */}
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {activeGoals.length > 0 && activeSprintIds.size > 0 && (
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.04, y: -1 }}
                      whileTap={{ scale: 0.94 }}
                      transition={SPRING_BOUNCE}
                      onClick={() => {
                        hapticTick(10);
                        onNewTask(goalFilter !== 'all' ? goalFilter : undefined);
                      }}
                      className="am-cta-gleam am-orbit-glass-active min-h-[46px] px-6 rounded-full text-sm font-extrabold inline-flex items-center gap-2 whitespace-nowrap"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{t.newTask}</span>
                    </motion.button>
                  )}
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.04, y: -1 }}
                    whileTap={{ scale: 0.94 }}
                    transition={SPRING_BOUNCE}
                    onClick={() => {
                      hapticTick(8);
                      onNewGoal();
                    }}
                    className="am-orbit-glass min-h-[46px] px-5 rounded-full text-sm font-bold text-white inline-flex items-center gap-2 hover:bg-white/22 whitespace-nowrap"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{t.newGoal}</span>
                  </motion.button>
                </div>
              </div>

              {/* Interactive Progress Artwork (seed -> seedling -> leaves -> bloom) */}
              <div className="hidden sm:flex items-center justify-center shrink-0">
                <OrbitBloom
                  pct={grouped.scopeTotal > 0 ? grouped.scopePct : 0}
                  size={134}
                />
              </div>
            </div>
          </InteractiveOrbitCard>

          {/* Calm Single-Plane Bento Grid (Flat hairline lists inside paper planes!) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-6 min-w-0">
              {/* Overdue Single-Plane Panel */}
              {grouped.overdue.length > 0 && (
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-[var(--am-error)] shrink-0" />
                      <h2 className="text-[17px] font-extrabold text-[var(--am-error)]">
                        {t.overdueTitle}
                      </h2>
                      <span className="text-xs font-bold text-ink-muted tabular-nums">
                        ({formatNumberLocale(grouped.overdue.length, lang, 0)})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void moveOverdueToToday(grouped.overdue)}
                      className="am-press min-h-[36px] px-4 rounded-full bg-[var(--am-peach)] text-[#8c3d0d] dark:text-[#ffd8bf] text-xs font-bold hover:opacity-90 whitespace-nowrap"
                    >
                      {t.moveAllToToday}
                    </button>
                  </div>
                  <div className="rounded-[28px] surface-card overflow-hidden">
                    {grouped.overdue.map((tk) => (
                      <TaskRow
                        key={tk.id}
                        flat
                        task={tk}
                        subtitle={[getGoalTitle(tk.goalId), getSprintTitle(tk.sprintId)].filter(Boolean).join(' · ')}
                        accentColor="var(--am-error)"
                        onEdit={onEditTask}
                        showDueDate
                        showPostpone
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* Active Scope Tasks Panel */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-extrabold text-ink">
                      {scope === 'today' ? t.todaySectionTitle : scopeLabels[scope]}
                    </h2>
                    <span className="text-xs font-bold text-ink-muted tabular-nums">
                      ({formatNumberLocale(grouped.dueInScope.length, lang, 0)})
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-ink-muted tabular-nums">
                    {formatNumberLocale(grouped.doneInScope.length, lang, 0)} {t.doneToday}
                  </span>
                </div>

                {grouped.dueInScope.length === 0 ? (
                  <div className="rounded-[28px] surface-card p-8 text-center space-y-3">
                    {grouped.doneInScope.length > 0 ? (
                      <div className="inline-flex items-center justify-center gap-2 text-[var(--am-good)] font-extrabold text-base">
                        <CheckCircle2 className="h-5 w-5" />
                        <span>{t.allTasksDoneTitle}</span>
                        <Sparkles className="h-4 w-4" />
                      </div>
                    ) : (
                      <>
                        <p className="text-base font-bold text-ink">{t.noTasksTodayTitle}</p>
                        <p className="text-sm text-ink-secondary">{t.noTasksTodayDesc}</p>
                      </>
                    )}
                    <div className="pt-1 flex justify-center">
                      <button
                        type="button"
                        onClick={() =>
                          activeGoals.length === 0 || activeSprintIds.size === 0
                            ? onNewGoal()
                            : onNewTask(goalFilter !== 'all' ? goalFilter : undefined)
                        }
                        className="am-press min-h-[44px] inline-flex items-center gap-1.5 px-6 rounded-full bg-accent text-on-accent text-sm font-bold"
                      >
                        <Plus className="h-4 w-4" />
                        <span>{activeGoals.length === 0 ? t.newGoal : t.newTask}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-[28px] surface-card overflow-hidden">
                    {grouped.dueInScope.map((tk) => (
                      <TaskRow
                        key={tk.id}
                        flat
                        task={tk}
                        subtitle={[getGoalTitle(tk.goalId), getSprintTitle(tk.sprintId)].filter(Boolean).join(' · ')}
                        accentColor={getGoalColor(tk.goalId)}
                        onEdit={onEditTask}
                        showDueDate={scope !== 'today'}
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* Collapsible Completed Panel */}
              {grouped.doneInScope.length > 0 && (
                <section className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setShowDoneToday((p) => !p)}
                    className="w-full flex items-center justify-between gap-2 px-2 py-1.5 text-start rounded-full hover:bg-elevated/60 transition-colors"
                  >
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-[var(--am-good)]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{t.doneTodayTitle}</span>
                      <span className="text-ink-muted tabular-nums">
                        ({formatNumberLocale(grouped.doneInScope.length, lang, 0)})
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
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="rounded-[28px] surface-card overflow-hidden">
                          {grouped.doneInScope.map((tk) => (
                            <TaskRow
                              key={tk.id}
                              flat
                              task={tk}
                              subtitle={[getGoalTitle(tk.goalId), getSprintTitle(tk.sprintId)].filter(Boolean).join(' · ')}
                              accentColor="var(--am-good)"
                              onEdit={onEditTask}
                              showDueDate={scope !== 'today'}
                            />
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </section>
              )}

              {/* Collapsible Upcoming Panel */}
              {grouped.upcoming.length > 0 && (
                <section className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setShowUpcoming((p) => !p)}
                    className="am-press w-full rounded-full surface-card px-5 py-3 flex items-center justify-between gap-2 hover:border-accent/45"
                  >
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-ink-secondary">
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
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="rounded-[28px] surface-card overflow-hidden">
                          {grouped.upcoming.slice(0, 20).map((tk) => (
                            <TaskRow
                              key={tk.id}
                              flat
                              task={tk}
                              subtitle={[getGoalTitle(tk.goalId), getSprintTitle(tk.sprintId)].filter(Boolean).join(' · ')}
                              accentColor={getGoalColor(tk.goalId)}
                              onEdit={onEditTask}
                              showDueDate
                            />
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </section>
              )}
            </div>

            {/* Secondary Column: Quiet Tonal Summary Fields + Active Goals Ledger */}
            <aside className="lg:col-span-4 space-y-5 min-w-0 lg:sticky lg:top-[100px]">
              {/* AMDesignPro Flat Tonal Pair with tactile hover lift & rolling numbers */}
              <div className="grid grid-cols-2 gap-3">
                <motion.div
                  whileHover={{ y: -3, scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  transition={SPRING_BOUNCE}
                  className="rounded-[24px] p-4 cursor-default"
                  style={{ backgroundColor: 'var(--am-mint)' }}
                >
                  <div className="text-xs font-semibold text-ink/75 inline-flex items-center gap-1">
                    <Trophy className="h-3.5 w-3.5 text-accent" />
                    <span>{t.levelLabel}</span>
                  </div>
                  <div className="mt-1.5 text-2xl font-extrabold text-ink">
                    <AnimatedNumber value={stats.level.level} lang={lang} />
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-ink/70">
                    <AnimatedNumber value={stats.totalXp} lang={lang} /> {t.xpLabel}
                  </div>
                </motion.div>

                <motion.div
                  whileHover={{ y: -3, scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  transition={SPRING_BOUNCE}
                  className="rounded-[24px] p-4 cursor-default"
                  style={{ backgroundColor: 'var(--am-peach)' }}
                >
                  <div className="text-xs font-semibold text-ink/75 inline-flex items-center gap-1">
                    <Flame className="h-3.5 w-3.5 text-[var(--am-terracotta)]" />
                    <span>{t.statsStreak}</span>
                  </div>
                  <div className="mt-1.5 text-2xl font-extrabold text-ink">
                    <AnimatedNumber value={stats.streak} lang={lang} />
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-ink/70">
                    {t.days}
                  </div>
                </motion.div>
              </div>

              {/* Active Goals Ledger (AMDesignPro hairline rows + tinted symbols) */}
              {activeGoals.length > 0 && (
                <section className="rounded-[28px] surface-card p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2 pb-1">
                    <h2 className="text-[17px] font-extrabold text-ink">{t.activeGoalsStrip}</h2>
                    <button
                      type="button"
                      onClick={onNewGoal}
                      className="text-xs font-bold text-accent hover:opacity-80 inline-flex items-center gap-1"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{t.newGoal}</span>
                    </button>
                  </div>
                  <div>
                    {activeGoals.map((goal: Goal) => {
                      const prog = getGoalTreeProgress(goal, sprints, tasks);
                      const cat = categories.find((c) => c.id === goal.categoryIds[0]);
                      return (
                        <button
                          key={goal.id}
                          type="button"
                          onClick={() => onOpenGoalInTree(goal.id)}
                          className="am-row-divider am-press w-full py-3 px-2 -mx-2 rounded-[18px] hover:bg-elevated/60 text-start flex items-center gap-3"
                        >
                          <div
                            className="am-symbol h-[42px] w-[42px]"
                            style={{ backgroundColor: cat ? `${cat.color}20` : 'var(--am-lilac)' }}
                          >
                            <CategoryIcon
                              name={cat?.icon || 'Target'}
                              color={cat?.color || 'var(--am-action)'}
                              className="h-5 w-5"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-bold text-ink truncate">{goal.title}</div>
                            <div className="mt-0.5 text-xs text-ink-muted tabular-nums">
                              {cat ? `${getCategoryLabel(cat, lang)} · ` : ''}
                              {formatNumberLocale(prog.taskDone, lang, 0)}/{formatNumberLocale(prog.taskTotal, lang, 0)} {t.task}
                            </div>
                          </div>
                          <span className="text-sm font-extrabold tabular-nums text-accent shrink-0">
                            {formatNumberLocale(prog.pct, lang, 0)}%
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  );
};
