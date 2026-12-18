import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeftRight, CheckCircle2, Flame, Plus, Sparkles, Trophy } from 'lucide-react';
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
  const { t, lang } = usePreferences();
  const { loading, loadError, retrySync, goals, categories, targets, kpis } = useWorkspace();
  const {
    sprints,
    tasks,
    treeLoading,
    stats,
    loadSampleGoalTree,
    convertLegacyTarget,
    convertLegacyKpi,
  } = useGoalTree();

  const [seeding, setSeeding] = useState(false);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const today = todayDateKey();

  const activeGoals = useMemo(() => goals.filter((g) => g.status !== 'archived'), [goals]);
  const legacyTargets = useMemo(() => targets.filter((x) => x.status !== 'archived'), [targets]);
  const legacyKpis = useMemo(() => kpis.filter((x) => x.status !== 'archived'), [kpis]);

  const todayTasks = useMemo(() => {
    const pending = tasks.filter((tk) => tk.status !== 'archived' && !tk.completed);
    const doneToday = tasks.filter((tk) => tk.status !== 'archived' && tk.completed && tk.completedDate === today);
    // Prioritize tasks due today or overdue first, then upcoming
    const sortedPending = [...pending].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return {
      pending: sortedPending,
      doneToday,
      allTodayEmpty: sortedPending.length === 0 && doneToday.length === 0,
    };
  }, [tasks, today]);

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

  const isBrandNew = activeGoals.length === 0 && tasks.length === 0 && legacyTargets.length === 0 && legacyKpis.length === 0;

  return (
    <div className="space-y-6">
      {loadError && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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

      {/* Date Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-ink-muted">{formatDateDisplay(today, lang, 'full')}</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-ink">{t.navToday}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onNewGoal}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-full glass-card text-xs font-semibold text-ink hover:border-accent/40 transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 text-accent" />
            <span>{t.newGoal}</span>
          </button>
          {activeGoals.length > 0 && sprints.length > 0 && (
            <button
              type="button"
              onClick={() => onNewTask()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-5 rounded-full bg-accent text-on-accent text-xs font-semibold hover:bg-accent-hover shadow-sm transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.newTask}</span>
            </button>
          )}
        </div>
      </div>

      {/* Gamified XP & Level Frosted Hero Bar */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="rounded-3xl glass-card p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-14 w-14 rounded-full bg-accent-soft border-2 border-accent/40 flex flex-col items-center justify-center shrink-0">
              <span className="text-[9px] font-bold text-accent uppercase">{t.levelLabel}</span>
              <span className="text-lg font-extrabold text-accent leading-none tabular-nums">
                {formatNumberLocale(stats.level.level, lang, 0)}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-500 shrink-0" />
                <span className="text-sm font-bold text-ink tabular-nums">
                  {formatNumberLocale(stats.totalXp, lang, 0)} {t.xpLabel}
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full max-w-xs rounded-full bg-elevated overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400"
                  initial={false}
                  animate={{ width: `${stats.level.progressPct}%` }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
              <div className="mt-1 text-[11px] text-ink-muted tabular-nums">
                {formatNumberLocale(stats.level.currentLevelXp, lang, 0)} /{' '}
                {formatNumberLocale(stats.level.nextLevelXp, lang, 0)} XP
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex flex-col items-center px-3.5 py-2 rounded-2xl bg-amber-500/10 border border-amber-500/20">
              <Flame className="h-4 w-4 text-amber-500" />
              <span className="mt-0.5 text-sm font-bold text-ink tabular-nums">
                {formatNumberLocale(stats.streak, lang, 0)}
              </span>
              <span className="text-[10px] text-ink-muted">{t.days}</span>
            </div>
          </div>
        </div>

        {/* 3-Step Micro Guide Bar (keeps mental model crystal clear) */}
        <div className="pt-3 border-t border-line flex flex-wrap items-center gap-2 text-[11px] font-semibold text-ink-secondary">
          <span className="text-ink-muted">{t.howItWorksTitle}:</span>
          <span className="px-2.5 py-1 rounded-full bg-elevated/80">{t.step1Short}</span>
          <span aria-hidden="true" className="text-ink-muted">→</span>
          <span className="px-2.5 py-1 rounded-full bg-elevated/80">{t.step2Short}</span>
          <span aria-hidden="true" className="text-ink-muted">→</span>
          <span className="px-2.5 py-1 rounded-full bg-accent-soft text-accent">{t.step3Short}</span>
        </div>
      </motion.section>

      {/* Legacy Targets/KPIs 1-Tap Conversion Card (only if user has old items!) */}
      {(legacyTargets.length > 0 || legacyKpis.length > 0) && (
        <section className="rounded-3xl border border-amber-500/30 bg-amber-500/10 p-5 space-y-3">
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
                className="flex items-center justify-between gap-3 rounded-full bg-surface/80 border border-line px-4 py-2"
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
                className="flex items-center justify-between gap-3 rounded-full bg-surface/80 border border-line px-4 py-2"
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
        <div className="space-y-6">
          {/* Today's Actionable Tasks */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-ink">{t.todayTasksTitle}</h2>
                <p className="text-xs text-ink-muted">{t.todayTasksHint}</p>
              </div>
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-elevated text-ink-secondary tabular-nums">
                {formatNumberLocale(todayTasks.doneToday.length, lang, 0)} {t.doneToday}
              </span>
            </div>

            {todayTasks.allTodayEmpty ? (
              <div className="rounded-3xl glass-card p-6 text-center space-y-3">
                <p className="text-sm text-ink-secondary">{t.noTasksYet}</p>
                <button
                  type="button"
                  onClick={() => (activeGoals.length === 0 ? onNewGoal() : onNewTask())}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-5 rounded-full bg-accent text-on-accent text-xs font-semibold"
                >
                  <Plus className="h-4 w-4" />
                  <span>{activeGoals.length === 0 ? t.newGoal : t.newTask}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {todayTasks.pending.slice(0, 12).map((tk) => (
                  <TaskRow
                    key={tk.id}
                    task={tk}
                    subtitle={[getGoalTitle(tk.goalId), getSprintTitle(tk.sprintId)].filter(Boolean).join(' · ')}
                    accentColor={getGoalColor(tk.goalId)}
                    onEdit={onEditTask}
                    showDueDate
                  />
                ))}

                {todayTasks.pending.length === 0 && todayTasks.doneToday.length > 0 && (
                  <div className="rounded-3xl glass-card p-5 flex items-center justify-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold text-sm">
                    <CheckCircle2 className="h-5 w-5" />
                    <span>{t.allTasksDoneTitle}</span>
                    <Sparkles className="h-4 w-4" />
                  </div>
                )}

                {todayTasks.doneToday.length > 0 && (
                  <div className="pt-2 space-y-2">
                    {todayTasks.doneToday.map((tk) => (
                      <TaskRow
                        key={tk.id}
                        task={tk}
                        subtitle={[getGoalTitle(tk.goalId), getSprintTitle(tk.sprintId)].filter(Boolean).join(' · ')}
                        accentColor="#10B981"
                        onEdit={onEditTask}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Active Goals Strip */}
          {activeGoals.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-ink">{t.activeGoalsStrip}</h2>
                <button
                  type="button"
                  onClick={onNewGoal}
                  className="text-xs font-semibold text-accent hover:opacity-80 inline-flex items-center gap-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t.newGoal}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {activeGoals.map((goal: Goal) => {
                  const prog = getGoalTreeProgress(goal, sprints, tasks);
                  const cat = categories.find((c) => c.id === goal.categoryIds[0]);
                  return (
                    <button
                      key={goal.id}
                      type="button"
                      onClick={() => onOpenGoalInTree(goal.id)}
                      className="rounded-3xl glass-card p-4 text-start flex items-center gap-3.5 hover:border-accent/40 transition-all active:scale-[0.99]"
                    >
                      <ProgressRing
                        value={prog.pct}
                        size={54}
                        strokeWidth={5}
                        color={prog.isComplete ? '#10B981' : cat?.color || 'var(--accent-main)'}
                      >
                        <span className="text-xs font-bold tabular-nums text-ink">
                          {formatNumberLocale(prog.pct, lang, 0)}%
                        </span>
                      </ProgressRing>
                      <div className="min-w-0 flex-1">
                        {cat && (
                          <span className="text-[11px] font-semibold" style={{ color: cat.color }}>
                            {getCategoryLabel(cat, lang)}
                          </span>
                        )}
                        <div className="text-sm font-bold text-ink truncate">{goal.title}</div>
                        <div className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                          {formatNumberLocale(prog.sprintTotal, lang, 0)} {t.sprint} ·{' '}
                          {formatNumberLocale(prog.taskDone, lang, 0)}/{formatNumberLocale(prog.taskTotal, lang, 0)} {t.task}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
