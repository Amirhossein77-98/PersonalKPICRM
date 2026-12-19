import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Archive,
  ArchiveRestore,
  ChevronDown,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Flag,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { useGoalTree } from '../../hooks/useGoalTree';
import { usePreferences } from '../../hooks/usePreferences';
import { useWorkspace } from '../../hooks/useWorkspace';
import { formatDateDisplay, formatNumberLocale, todayDateKey } from '../../lib/calendar';
import { getGoalTreeProgress, getSprintProgressPct, getSprintTimePace } from '../../lib/gamification';
import { getCategoryLabel } from '../../lib/i18n';
import type { Goal, Sprint, TaskItem } from '../../lib/types';
import { CategoryIcon, ConfirmDialog, EmptyState, ProgressRing } from '../ui/Primitives';
import { TaskRow } from '../ui/TaskRow';

type ViewBucket = 'active' | 'completed' | 'archived';

interface SimpleGoalsViewProps {
  focusGoalId?: string;
  onNewGoal: () => void;
  onEditGoal: (goal: Goal) => void;
  onNewSprint: (goalId: string) => void;
  onEditSprint: (sprint: Sprint) => void;
  onNewTask: (goalId: string, sprintId: string) => void;
  onEditTask: (task: TaskItem) => void;
}

const SPRINT_TASK_PREVIEW_LIMIT = 8;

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
  const {
    sprints,
    tasks,
    saveTask,
    loadSampleGoalTree,
    duplicateGoal,
    duplicateSprint,
    archiveGoal,
    restoreGoal,
    deleteGoalTree,
    archiveSprint,
    restoreSprint,
    deleteSprint,
  } = useGoalTree();

  const [bucket, setBucket] = useState<ViewBucket>('active');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(focusGoalId || null);
  const [quickDrafts, setQuickDrafts] = useState<Record<string, string>>({});
  const [addingSprintId, setAddingSprintId] = useState<string | null>(null);
  const [hiddenDoneBySprint, setHiddenDoneBySprint] = useState<Record<string, boolean>>({});
  const [expandedListBySprint, setExpandedListBySprint] = useState<Record<string, boolean>>({});
  const [seeding, setSeeding] = useState(false);
  const [confirmPermanent, setConfirmPermanent] = useState<{ kind: 'goal' | 'sprint'; id: string } | null>(null);

  useEffect(() => {
    if (focusGoalId) {
      setBucket('active');
      setExpandedGoalId(focusGoalId);
    }
  }, [focusGoalId]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const archivedSprints = useMemo(
    () => sprints.filter((s) => s.status === 'archived'),
    [sprints]
  );

  const filteredGoals = useMemo(() => {
    return goals.filter((g) => {
      const prog = getGoalTreeProgress(g, sprints, tasks);
      const isArchived = g.status === 'archived';
      const isCompleted = !isArchived && prog.isComplete;

      if (bucket === 'archived' && !isArchived) return false;
      if (bucket === 'completed' && !isCompleted) return false;
      if (bucket === 'active' && (isArchived || isCompleted)) return false;

      if (catFilter !== 'all' && !g.categoryIds.includes(catFilter)) return false;

      if (normalizedQuery) {
        const goalMatch =
          g.title.toLowerCase().includes(normalizedQuery) ||
          (g.description || '').toLowerCase().includes(normalizedQuery);
        if (goalMatch) return true;
        const gSprints = sprints.filter((s) => s.goalId === g.id);
        const sprintMatch = gSprints.some(
          (s) =>
            s.title.toLowerCase().includes(normalizedQuery) ||
            (s.description || '').toLowerCase().includes(normalizedQuery)
        );
        if (sprintMatch) return true;
        const gTasks = tasks.filter((tk) => tk.goalId === g.id);
        const taskMatch = gTasks.some(
          (tk) =>
            tk.title.toLowerCase().includes(normalizedQuery) ||
            (tk.note || '').toLowerCase().includes(normalizedQuery)
        );
        return taskMatch;
      }

      return true;
    });
  }, [goals, sprints, tasks, bucket, catFilter, normalizedQuery]);

  const counts = useMemo(() => {
    let active = 0;
    let completed = 0;
    let archived = 0;
    goals.forEach((g) => {
      if (g.status === 'archived') archived += 1;
      else if (getGoalTreeProgress(g, sprints, tasks).isComplete) completed += 1;
      else active += 1;
    });
    return { active, completed, archived: archived + archivedSprints.length };
  }, [goals, sprints, tasks, archivedSprints.length]);

  useEffect(() => {
    if (!expandedGoalId && filteredGoals.length > 0 && bucket !== 'archived') {
      setExpandedGoalId(filteredGoals[0].id);
    }
  }, [filteredGoals, expandedGoalId, bucket]);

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

  const handlePermanentDelete = async () => {
    if (!confirmPermanent) return;
    if (confirmPermanent.kind === 'goal') await deleteGoalTree(confirmPermanent.id);
    else await deleteSprint(confirmPermanent.id);
    setConfirmPermanent(null);
  };

  return (
    <div className="space-y-4">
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
          className="am-press self-start sm:self-auto min-h-[44px] inline-flex items-center gap-1.5 px-6 rounded-full bg-accent text-on-accent text-sm font-bold hover:bg-accent-hover shadow-sm whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>{t.newGoal}</span>
        </button>
      </div>

      {/* Search & Status Segmented Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search className="h-4 w-4 text-ink-muted absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.goalsSearchPlaceholder}
            className="w-full min-h-[46px] rounded-full surface-card ps-11 pe-10 text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={t.close}
              className="am-press absolute end-2.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full inline-flex items-center justify-center text-ink-muted hover:bg-elevated"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="inline-flex items-center p-1.5 rounded-full bg-elevated/85 border border-line self-start sm:self-auto">
          {(
            [
              { id: 'active' as const, label: t.tabActive, count: counts.active },
              { id: 'completed' as const, label: t.tabCompleted, count: counts.completed },
              { id: 'archived' as const, label: t.tabArchived, count: counts.archived },
            ] as const
          ).map((tab) => {
            const active = bucket === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBucket(tab.id)}
                className={`am-press min-h-[36px] px-4 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
                  active ? 'bg-surface text-accent shadow-xs border border-line' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`tabular-nums text-[11px] ${active ? 'text-accent' : 'text-ink-muted'}`}>
                  {formatNumberLocale(tab.count, lang, 0)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Filter Pills */}
      {bucket !== 'archived' && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setCatFilter('all')}
            className={`min-h-[34px] px-3.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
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
                className={`min-h-[34px] px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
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
      )}

      {/* Archived View */}
      {bucket === 'archived' ? (
        filteredGoals.length === 0 && archivedSprints.length === 0 ? (
          <EmptyState
            title={t.emptyArchivedTitle}
            description={t.emptyArchivedDesc}
            primaryLabel={t.tabActive}
            onPrimary={() => setBucket('active')}
            lang={lang}
          />
        ) : (
          <div className="space-y-3">
            {filteredGoals.map((goal) => (
              <div
                key={goal.id}
                className="rounded-3xl glass-card p-4 sm:p-5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-ink-muted">{t.goal}</div>
                  <div className="text-sm font-bold text-ink truncate">{goal.title}</div>
                  {goal.description && (
                    <div className="mt-0.5 text-xs text-ink-secondary truncate">{goal.description}</div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void restoreGoal(goal)}
                    className="min-h-[36px] px-3.5 rounded-full bg-accent-soft text-accent text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
                  >
                    <ArchiveRestore className="h-3.5 w-3.5" />
                    <span>{t.restore}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmPermanent({ kind: 'goal', id: goal.id })}
                    aria-label={t.deletePermanent}
                    className="h-9 w-9 rounded-full inline-flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}

            {archivedSprints.map((sprint) => {
              const parent = goals.find((g) => g.id === sprint.goalId);
              return (
                <div
                  key={sprint.id}
                  className="rounded-3xl glass-card p-4 sm:p-5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-ink-muted">
                      {t.sprint} {parent ? `· ${parent.title}` : ''}
                    </div>
                    <div className="text-sm font-bold text-ink truncate">{sprint.title}</div>
                    {sprint.description && (
                      <div className="mt-0.5 text-xs text-ink-secondary truncate">{sprint.description}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void restoreSprint(sprint)}
                      className="min-h-[36px] px-3.5 rounded-full bg-accent-soft text-accent text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
                    >
                      <ArchiveRestore className="h-3.5 w-3.5" />
                      <span>{t.restore}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmPermanent({ kind: 'sprint', id: sprint.id })}
                      aria-label={t.deletePermanent}
                      className="h-9 w-9 rounded-full inline-flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : filteredGoals.length === 0 ? (
        normalizedQuery || catFilter !== 'all' || bucket === 'completed' ? (
          <EmptyState
            title={t.emptySearchTitle}
            description={t.emptySearchDesc}
            primaryLabel={t.tabActive}
            onPrimary={() => {
              setSearchQuery('');
              setCatFilter('all');
              setBucket('active');
            }}
            lang={lang}
          />
        ) : (
          <EmptyState
            title={t.emptySimpleTitle}
            description={t.emptySimpleDesc}
            primaryLabel={t.newGoal}
            onPrimary={onNewGoal}
            secondaryLabel={seeding ? t.loadingSample : t.loadSimpleSample}
            onSecondary={() => void handleSeed()}
            lang={lang}
          />
        )
      ) : (
        <div className="space-y-4">
          {filteredGoals.map((goal) => {
            const prog = getGoalTreeProgress(goal, sprints, tasks);
            const cat = categories.find((c) => c.id === goal.categoryIds[0]);
            const isOpen = expandedGoalId === goal.id || Boolean(normalizedQuery);
            const goalSprints = sprints.filter((s) => s.goalId === goal.id && s.status !== 'archived');
            const color = prog.isComplete ? 'var(--am-good)' : cat?.color || 'var(--am-action)';

            return (
              <motion.div
                key={goal.id}
                layout="position"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, ease: [0.2, 0.85, 0.22, 1] }}
                className="rounded-[30px] surface-card am-card-lift overflow-hidden"
              >
                {/* Goal Header */}
                <div className="p-4 sm:p-5 flex items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => setExpandedGoalId(isOpen && !normalizedQuery ? null : goal.id)}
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

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void duplicateGoal(goal)}
                      aria-label={t.duplicate}
                      title={t.duplicate}
                      className="h-8 w-8 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-accent hover:bg-accent-soft transition-colors"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void archiveGoal(goal)}
                      aria-label={t.archive}
                      title={t.archive}
                      className="h-8 w-8 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-amber-600 hover:bg-amber-500/12 transition-colors"
                    >
                      <Archive className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditGoal(goal)}
                      aria-label={t.edit}
                      title={t.edit}
                      className="h-8 w-8 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-elevated"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedGoalId(isOpen ? null : goal.id)}
                      aria-label="Toggle"
                      className="h-8 w-8 rounded-full inline-flex items-center justify-center text-ink-secondary hover:bg-elevated"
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
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden border-t border-line bg-elevated/25"
                    >
                      <div className="p-4 sm:p-5 space-y-4">
                        {goal.description && (
                          <p className="text-xs text-ink-secondary leading-relaxed px-1">{goal.description}</p>
                        )}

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
                            const pace = getSprintTimePace(sprint);
                            const hideDone = Boolean(hiddenDoneBySprint[sprint.id]);
                            const expandAll = Boolean(expandedListBySprint[sprint.id]) || Boolean(normalizedQuery);

                            const allSprintTasks = tasks.filter(
                              (tk) => tk.sprintId === sprint.id && tk.status !== 'archived'
                            );
                            const filteredSprintTasks = allSprintTasks.filter((tk) => {
                              if (hideDone && tk.completed) return false;
                              if (normalizedQuery) {
                                const hit =
                                  tk.title.toLowerCase().includes(normalizedQuery) ||
                                  (tk.note || '').toLowerCase().includes(normalizedQuery);
                                if (!hit && !sprint.title.toLowerCase().includes(normalizedQuery)) {
                                  return false;
                                }
                              }
                              return true;
                            });

                            const hasOverflow =
                              !expandAll && filteredSprintTasks.length > SPRINT_TASK_PREVIEW_LIMIT;
                            const visibleTasks = hasOverflow
                              ? filteredSprintTasks.slice(0, SPRINT_TASK_PREVIEW_LIMIT)
                              : filteredSprintTasks;

                            return (
                              <div
                                key={sprint.id}
                                className="rounded-[24px] border border-line bg-surface p-4 sm:p-5 space-y-3.5"
                              >
                                {/* Sprint Header */}
                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2">
                                      <Zap
                                        className={`h-4 w-4 shrink-0 ${
                                          sp.isComplete ? 'text-blue-600 dark:text-sky-400' : 'text-accent'
                                        }`}
                                      />
                                      <h3 className="text-sm font-bold text-ink truncate">{sprint.title}</h3>
                                    </div>
                                    {sprint.description && (
                                      <p className="mt-1 text-xs text-ink-secondary line-clamp-2">
                                        {sprint.description}
                                      </p>
                                    )}
                                    <div className="mt-2 flex flex-wrap items-center gap-2.5">
                                      <div className="h-2.5 w-36 am-meter-track">
                                        <motion.div
                                          className="h-full rounded-full am-meter-fill"
                                          initial={false}
                                          animate={{ width: `${sp.pct}%` }}
                                          transition={{ duration: 0.45, ease: [0.2, 0.85, 0.22, 1] }}
                                          style={{
                                            backgroundColor: sp.isComplete ? 'var(--am-good)' : color,
                                          }}
                                        />
                                      </div>
                                      <span className="text-[11px] font-semibold text-ink-secondary tabular-nums">
                                        {formatNumberLocale(sp.pct, lang, 0)}% · {formatNumberLocale(sp.doneCount, lang, 0)}/
                                        {formatNumberLocale(sp.totalCount, lang, 0)}
                                      </span>
                                      <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted tabular-nums">
                                        <Clock className="h-3 w-3" />
                                        {pace.isEnded
                                          ? t.sprintEndedLabel
                                          : pace.isUpcoming
                                            ? t.sprintUpcomingLabel
                                            : `${t.sprintDayLabel} ${formatNumberLocale(pace.elapsedDays, lang, 0)} ${t.sprintOfLabel} ${formatNumberLocale(pace.totalDays, lang, 0)}`}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0 flex-wrap">
                                    {sp.doneCount > 0 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setHiddenDoneBySprint((prev) => ({
                                            ...prev,
                                            [sprint.id]: !prev[sprint.id],
                                          }))
                                        }
                                        title={hideDone ? t.showCompleted : t.hideCompleted}
                                        className={`h-8 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                                          hideDone
                                            ? 'bg-accent-soft text-accent'
                                            : 'text-ink-muted hover:text-ink hover:bg-elevated'
                                        }`}
                                      >
                                        {hideDone ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                                        <span className="hidden sm:inline">
                                          {hideDone ? t.showCompleted : t.hideCompleted}
                                        </span>
                                      </button>
                                    )}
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
                                      onClick={() => void archiveSprint(sprint)}
                                      aria-label={t.archive}
                                      title={t.archive}
                                      className="h-8 w-8 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-amber-600 hover:bg-amber-500/12 transition-colors"
                                    >
                                      <Archive className="h-3.5 w-3.5" />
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

                                {/* Sprint Tasks — flat hairline rows inside a single calm plane */}
                                {visibleTasks.length > 0 && (
                                  <div className="rounded-[20px] border border-line bg-canvas/35 overflow-hidden">
                                    {visibleTasks.map((tk) => (
                                      <TaskRow
                                        key={tk.id}
                                        flat
                                        task={tk}
                                        accentColor={color}
                                        onEdit={onEditTask}
                                        showDueDate
                                      />
                                    ))}
                                  </div>
                                )}

                                {/* Expand / Collapse long lists */}
                                {filteredSprintTasks.length > SPRINT_TASK_PREVIEW_LIMIT && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedListBySprint((prev) => ({
                                        ...prev,
                                        [sprint.id]: !prev[sprint.id],
                                      }))
                                    }
                                    className="w-full min-h-[34px] rounded-full bg-elevated/70 hover:bg-elevated text-xs font-semibold text-ink-secondary transition-colors tabular-nums"
                                  >
                                    {expandAll
                                      ? t.collapseTasks
                                      : `${t.showAllTasksPrefix} (${formatNumberLocale(filteredSprintTasks.length, lang, 0)})`}
                                  </button>
                                )}

                                {/* Inline Quick-Add Task Pill Input */}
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
                                    className="flex-1 min-h-[38px] rounded-full border border-line bg-elevated/65 px-4 text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-accent"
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
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-4 rounded-full border border-dashed border-accent/50 text-accent text-xs font-semibold hover:bg-accent-soft/50 transition-colors"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>{t.newSprint}</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmPermanent)}
        title={t.deleteConfirmTitle}
        description={t.deletePermanentDesc}
        confirmLabel={t.deletePermanent}
        cancelLabel={t.cancel}
        onConfirm={() => void handlePermanentDelete()}
        onCancel={() => setConfirmPermanent(null)}
      />
    </div>
  );
};
