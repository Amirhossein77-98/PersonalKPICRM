import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Copy, Flag, Pencil, Plus, Zap } from 'lucide-react';
import { useGoalTree } from '../../hooks/useGoalTree';
import { usePreferences } from '../../hooks/usePreferences';
import { useWorkspace } from '../../hooks/useWorkspace';
import { formatDateDisplay, formatNumberLocale, todayDateKey } from '../../lib/calendar';
import { getGoalTreeProgress, getSprintProgressPct } from '../../lib/gamification';
import { getCategoryLabel } from '../../lib/i18n';
import type { Goal, Sprint, TaskItem } from '../../lib/types';
import { CategoryIcon, EmptyState, ProgressRing } from '../ui/Primitives';
import { TaskRow } from '../ui/TaskRow';

interface SimpleGoalsViewProps {
  focusGoalId?: string;
  onNewGoal: () => void;
  onEditGoal: (goal: Goal) => void;
  onNewSprint: (goalId: string) => void;
  onEditSprint: (sprint: Sprint) => void;
  onNewTask: (goalId: string, sprintId: string) => void;
  onEditTask: (task: TaskItem) => void;
}

export const SimpleGoalsView: React.FC<SimpleGoalsViewProps> = ({
  focusGoalId,
  onNewGoal,
  onEditGoal,
  onNewSprint,
  onEditSprint,
  onNewTask,
  onEditTask,
}) => {
  const { t, lang } = usePreferences();
  const { categories, goals } = useWorkspace();
  const { sprints, tasks, saveTask, loadSampleGoalTree, duplicateGoal, duplicateSprint } = useGoalTree();

  const [catFilter, setCatFilter] = useState<string>('all');
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(focusGoalId || null);
  const [quickDrafts, setQuickDrafts] = useState<Record<string, string>>({});
  const [addingSprintId, setAddingSprintId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    if (focusGoalId) setExpandedGoalId(focusGoalId);
  }, [focusGoalId]);

  const activeGoals = useMemo(() => {
    return goals.filter((g) => {
      if (g.status === 'archived') return false;
      if (catFilter !== 'all' && !g.categoryIds.includes(catFilter)) return false;
      return true;
    });
  }, [goals, catFilter]);

  useEffect(() => {
    if (!expandedGoalId && activeGoals.length > 0) {
      setExpandedGoalId(activeGoals[0].id);
    }
  }, [activeGoals, expandedGoalId]);

  const handleQuickAddTask = async (e: React.FormEvent, goalId: string, sprintId: string) => {
    e.preventDefault();
    const text = (quickDrafts[sprintId] || '').trim();
    if (!text) return;
    setAddingSprintId(sprintId);
    try {
      await saveTask({
        goalId,
        sprintId,
        title: text,
        kind: 'check',
        targetValue: 1,
        difficulty: 'medium',
        dueDate: todayDateKey(),
      });
      setQuickDrafts((prev) => ({ ...prev, [sprintId]: '' }));
    } finally {
      setAddingSprintId(null);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await loadSampleGoalTree();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">{t.navGoals}</h1>
          <p className="mt-0.5 text-xs text-ink-muted">
            {t.step1Short} → {t.step2Short} → {t.step3Short}
          </p>
        </div>
        <button
          type="button"
          onClick={onNewGoal}
          className="self-start sm:self-auto min-h-[42px] inline-flex items-center gap-1.5 px-5 rounded-full bg-accent text-on-accent text-xs font-semibold hover:bg-accent-hover shadow-sm transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>{t.newGoal}</span>
        </button>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => setCatFilter('all')}
          className={`min-h-[36px] px-4 rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
            catFilter === 'all' ? 'bg-ink text-canvas' : 'glass-card text-ink-secondary hover:bg-elevated'
          }`}
        >
          {t.allCategories}
        </button>
        {categories.map((cat) => {
          const active = catFilter === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCatFilter(cat.id)}
              className={`min-h-[36px] px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                active ? 'text-white shadow-xs' : 'glass-card text-ink-secondary hover:bg-elevated'
              }`}
              style={active ? { backgroundColor: cat.color } : undefined}
            >
              <CategoryIcon name={cat.icon} color={active ? '#fff' : cat.color} className="h-3.5 w-3.5" />
              <span>{getCategoryLabel(cat, lang)}</span>
            </button>
          );
        })}
      </div>

      {activeGoals.length === 0 ? (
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
        <div className="space-y-4">
          {activeGoals.map((goal) => {
            const prog = getGoalTreeProgress(goal, sprints, tasks);
            const cat = categories.find((c) => c.id === goal.categoryIds[0]);
            const isOpen = expandedGoalId === goal.id;
            const goalSprints = sprints.filter((s) => s.goalId === goal.id && s.status !== 'archived');
            const color = prog.isComplete ? '#10B981' : cat?.color || 'var(--accent-main)';

            return (
              <div key={goal.id} className="rounded-3xl glass-card overflow-hidden transition-all">
                {/* Goal Header */}
                <div className="p-4 sm:p-5 flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setExpandedGoalId(isOpen ? null : goal.id)}
                    className="flex items-center gap-3.5 flex-1 min-w-0 text-start"
                  >
                    <ProgressRing value={prog.pct} size={56} strokeWidth={5} color={color}>
                      <span className="text-xs font-bold tabular-nums text-ink">
                        {formatNumberLocale(prog.pct, lang, 0)}%
                      </span>
                    </ProgressRing>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                        <span className="inline-flex items-center gap-1" style={{ color }}>
                          <Flag className="h-3 w-3" />
                          {cat ? getCategoryLabel(cat, lang) : t.goal}
                        </span>
                        <span className="text-ink-muted">·</span>
                        <span className="text-ink-muted tabular-nums">
                          {formatDateDisplay(goal.endDate, lang, 'short')}
                        </span>
                      </div>
                      <h2 className="mt-0.5 text-base font-bold text-ink truncate">{goal.title}</h2>
                      <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                        {formatNumberLocale(prog.sprintTotal, lang, 0)} {t.sprint} ·{' '}
                        {formatNumberLocale(prog.taskDone, lang, 0)}/{formatNumberLocale(prog.taskTotal, lang, 0)} {t.task}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void duplicateGoal(goal)}
                      aria-label={t.duplicate}
                      title={t.duplicate}
                      className="h-9 w-9 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-accent hover:bg-accent-soft transition-colors"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditGoal(goal)}
                      aria-label={t.edit}
                      title={t.edit}
                      className="h-9 w-9 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-elevated"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedGoalId(isOpen ? null : goal.id)}
                      aria-label="Toggle"
                      className="h-9 w-9 rounded-full inline-flex items-center justify-center text-ink-secondary hover:bg-elevated"
                    >
                      <ChevronDown className={`h-5 w-5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                  </div>
                </div>

                {/* Expandable Sprints & Tasks Tree */}
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden border-t border-line bg-elevated/25"
                    >
                      <div className="p-4 sm:p-5 space-y-4">
                        {goalSprints.length === 0 ? (
                          <div className="text-center py-4">
                            <button
                              type="button"
                              onClick={() => onNewSprint(goal.id)}
                              className="min-h-[40px] inline-flex items-center gap-1.5 px-5 rounded-full bg-accent text-on-accent text-xs font-semibold"
                            >
                              <Plus className="h-4 w-4" />
                              <span>{t.newSprint}</span>
                            </button>
                          </div>
                        ) : (
                          goalSprints.map((sprint) => {
                            const sp = getSprintProgressPct(sprint.id, tasks);
                            const sprintTasks = tasks.filter(
                              (tk) => tk.sprintId === sprint.id && tk.status !== 'archived'
                            );
                            return (
                              <div
                                key={sprint.id}
                                className="rounded-3xl border border-line bg-surface/55 backdrop-blur-md p-4 space-y-3"
                              >
                                {/* Sprint Header */}
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2">
                                      <Zap
                                        className={`h-4 w-4 shrink-0 ${
                                          sp.isComplete ? 'text-emerald-500' : 'text-accent'
                                        }`}
                                      />
                                      <h3 className="text-sm font-bold text-ink truncate">{sprint.title}</h3>
                                    </div>
                                    <div className="mt-1.5 flex items-center gap-2.5">
                                      <div className="h-2 flex-1 max-w-[180px] rounded-full bg-elevated overflow-hidden">
                                        <div
                                          className="h-full rounded-full transition-all duration-300"
                                          style={{
                                            width: `${sp.pct}%`,
                                            backgroundColor: sp.isComplete ? '#10B981' : color,
                                          }}
                                        />
                                      </div>
                                      <span className="text-[11px] font-semibold text-ink-muted tabular-nums">
                                        {formatNumberLocale(sp.pct, lang, 0)}% · {formatNumberLocale(sp.doneCount, lang, 0)}/
                                        {formatNumberLocale(sp.totalCount, lang, 0)}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => void duplicateSprint(sprint)}
                                      aria-label={t.duplicate}
                                      title={t.duplicate}
                                      className="h-8 w-8 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-accent hover:bg-accent-soft transition-colors"
                                    >
                                      <Copy className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onEditSprint(sprint)}
                                      aria-label={t.edit}
                                      title={t.edit}
                                      className="h-8 w-8 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-elevated"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onNewTask(goal.id, sprint.id)}
                                      className="min-h-[32px] inline-flex items-center gap-1 px-3 rounded-full bg-accent-soft text-accent text-[11px] font-semibold hover:opacity-90 whitespace-nowrap"
                                    >
                                      <Plus className="h-3 w-3" />
                                      <span>{t.task}</span>
                                    </button>
                                  </div>
                                </div>

                                {/* Sprint Tasks */}
                                <div className="space-y-2">
                                  {sprintTasks.map((tk) => (
                                    <TaskRow
                                      key={tk.id}
                                      task={tk}
                                      accentColor={color}
                                      onEdit={onEditTask}
                                      showDueDate
                                    />
                                  ))}
                                </div>

                                {/* Super-Easy Inline Quick-Add Task Pill Input */}
                                <form
                                  onSubmit={(e) => void handleQuickAddTask(e, goal.id, sprint.id)}
                                  className="flex items-center gap-2 pt-1"
                                >
                                  <input
                                    type="text"
                                    value={quickDrafts[sprint.id] || ''}
                                    onChange={(e) =>
                                      setQuickDrafts((prev) => ({ ...prev, [sprint.id]: e.target.value }))
                                    }
                                    placeholder={t.quickTaskPlaceholder}
                                    maxLength={160}
                                    className="flex-1 min-h-[38px] rounded-full border border-line bg-elevated/60 px-4 text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-accent"
                                  />
                                  <button
                                    type="submit"
                                    disabled={addingSprintId === sprint.id || !(quickDrafts[sprint.id] || '').trim()}
                                    className="min-h-[38px] px-4 rounded-full bg-accent text-on-accent text-xs font-semibold hover:bg-accent-hover disabled:opacity-40 whitespace-nowrap shrink-0"
                                  >
                                    {t.addBtn}
                                  </button>
                                </form>
                              </div>
                            );
                          })
                        )}

                        <button
                          type="button"
                          onClick={() => onNewSprint(goal.id)}
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-4 rounded-full border border-dashed border-accent/45 text-accent text-xs font-semibold hover:bg-accent-soft/50 transition-colors"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>{t.newSprint}</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
