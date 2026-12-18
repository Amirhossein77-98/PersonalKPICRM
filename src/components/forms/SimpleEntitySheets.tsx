import React, { useEffect, useMemo, useState } from 'react';
import { Archive, ArchiveRestore, Check, Copy, Repeat, Sparkles, Trash2 } from 'lucide-react';
import { useGoalTree } from '../../hooks/useGoalTree';
import { usePreferences } from '../../hooks/usePreferences';
import { useWorkspace } from '../../hooks/useWorkspace';
import { addDays, formatNumberLocale, parseDateKey, todayDateKey } from '../../lib/calendar';
import { DIFFICULTY_XP, GOAL_TEMPLATES } from '../../lib/gamification';
import { getCategoryLabel } from '../../lib/i18n';
import type { Goal, Sprint, TaskDifficulty, TaskItem, TaskKind } from '../../lib/types';
import { BilingualDatePicker } from '../ui/BilingualDatePicker';
import { CategoryIcon, ConfirmDialog, SheetModal } from '../ui/Primitives';

type RepeatPattern = 'daily' | 'every_n' | 'weekdays' | 'weekly';

const WEEKDAY_OPTIONS_FA = [
  { day: 6, label: 'ش' },
  { day: 0, label: 'ی' },
  { day: 1, label: 'د' },
  { day: 2, label: 'س' },
  { day: 3, label: 'چ' },
  { day: 4, label: 'پ' },
  { day: 5, label: 'ج' },
];

const WEEKDAY_OPTIONS_EN = [
  { day: 0, label: 'Su' },
  { day: 1, label: 'Mo' },
  { day: 2, label: 'Tu' },
  { day: 3, label: 'We' },
  { day: 4, label: 'Th' },
  { day: 5, label: 'Fr' },
  { day: 6, label: 'Sa' },
];

function computeRecurringDates(
  startKey: string,
  endKey: string,
  pattern: RepeatPattern,
  everyN: number,
  weekdays: number[]
): string[] {
  if (!startKey || !endKey || endKey < startKey) return [];
  const results: string[] = [];
  const step = Math.max(1, Math.min(30, Math.round(everyN) || 1));
  const allowed = new Set(weekdays);
  let cursor = startKey;
  let guard = 0;

  while (cursor <= endKey && results.length < 60 && guard < 400) {
    if (pattern === 'daily') {
      results.push(cursor);
      cursor = addDays(cursor, 1);
    } else if (pattern === 'every_n') {
      results.push(cursor);
      cursor = addDays(cursor, step);
    } else if (pattern === 'weekly') {
      results.push(cursor);
      cursor = addDays(cursor, 7);
    } else {
      const dow = parseDateKey(cursor).getDay();
      if (allowed.has(dow)) results.push(cursor);
      cursor = addDays(cursor, 1);
    }
    guard += 1;
  }
  return results;
}

export type SimpleSheetMode =
  | { kind: 'goal'; item?: Goal }
  | { kind: 'sprint'; goalId?: string; item?: Sprint }
  | { kind: 'task'; goalId?: string; sprintId?: string; item?: TaskItem }
  | null;

interface SimpleEntitySheetsProps {
  mode: SimpleSheetMode;
  onClose: () => void;
}

export const SimpleEntitySheets: React.FC<SimpleEntitySheetsProps> = ({ mode, onClose }) => {
  const { t, lang, dir } = usePreferences();
  const { categories, goals, saveGoal } = useWorkspace();
  const {
    sprints,
    tasks,
    createGoalSimple,
    saveSprint,
    deleteSprint,
    archiveSprint,
    restoreSprint,
    archiveGoal,
    restoreGoal,
    deleteGoalTree,
    saveTask,
    createRecurringTasks,
    updateRecurringSeries,
    deleteRecurringSeries,
    duplicateGoal,
    duplicateSprint,
    duplicateTask,
    deleteTask,
  } = useGoalTree();

  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formErr, setFormErr] = useState('');

  // Goal fields
  const [gTitle, setGTitle] = useState('');
  const [gDesc, setGDesc] = useState('');
  const [gCat, setGCat] = useState('personal');
  const [gStart, setGStart] = useState(todayDateKey());
  const [gEnd, setGEnd] = useState(addDays(todayDateKey(), 30));
  const [gTemplate, setGTemplate] = useState<string>('');

  // Sprint fields
  const [sGoalId, setSGoalId] = useState('');
  const [sTitle, setSTitle] = useState('');
  const [sDesc, setSDesc] = useState('');
  const [sStart, setSStart] = useState(todayDateKey());
  const [sEnd, setSEnd] = useState(addDays(todayDateKey(), 14));

  // Task fields
  const [tGoalId, setTGoalId] = useState('');
  const [tSprintId, setTSprintId] = useState('');
  const [tTitle, setTTitle] = useState('');
  const [tNote, setTNote] = useState('');
  const [tKind, setTKind] = useState<TaskKind>('check');
  const [tTarget, setTTarget] = useState('5');
  const [tCurrent, setTCurrent] = useState('0');
  const [tUnit, setTUnit] = useState('');
  const [tDiff, setTDiff] = useState<TaskDifficulty>('medium');
  const [tDue, setTDue] = useState(todayDateKey());
  const [seriesScope, setSeriesScope] = useState<'single' | 'series'>('single');

  // Recurring task series state (new tasks only)
  const [isRecurring, setIsRecurring] = useState(false);
  const [rPattern, setRPattern] = useState<RepeatPattern>('daily');
  const [rEveryN, setREveryN] = useState(2);
  const [rStart, setRStart] = useState(todayDateKey());
  const [rEnd, setREnd] = useState(addDays(todayDateKey(), 13));
  const [rWeekdays, setRWeekdays] = useState<number[]>([6, 0, 1, 2, 3]);

  const recurringPreviewDates = useMemo(
    () =>
      isRecurring
        ? computeRecurringDates(rStart, rEnd, rPattern, rEveryN, rWeekdays)
        : [],
    [isRecurring, rStart, rEnd, rPattern, rEveryN, rWeekdays]
  );

  const editingTaskSeriesId = mode?.kind === 'task' ? mode.item?.seriesId || '' : '';
  const seriesRemainingCount = useMemo(() => {
    if (!editingTaskSeriesId) return 0;
    return tasks.filter((tk) => tk.seriesId === editingTaskSeriesId && !tk.completed).length;
  }, [editingTaskSeriesId, tasks]);

  useEffect(() => {
    setFormErr('');
    setConfirmDelete(false);
    setSeriesScope('single');
    if (!mode) return;
    const today = todayDateKey();

    if (mode.kind === 'goal') {
      if (mode.item) {
        setGTitle(mode.item.title);
        setGDesc(mode.item.description || '');
        setGCat(mode.item.categoryIds[0] || 'personal');
        setGStart(mode.item.startDate);
        setGEnd(mode.item.endDate);
        setGTemplate('');
      } else {
        setGTitle('');
        setGDesc('');
        setGCat('personal');
        setGStart(today);
        setGEnd(addDays(today, 30));
        setGTemplate('');
      }
    } else if (mode.kind === 'sprint') {
      if (mode.item) {
        setSGoalId(mode.item.goalId);
        setSTitle(mode.item.title);
        setSDesc(mode.item.description || '');
        setSStart(mode.item.startDate);
        setSEnd(mode.item.endDate);
      } else {
        const defGoal = mode.goalId || goals.find((g) => g.status !== 'archived')?.id || goals[0]?.id || '';
        setSGoalId(defGoal);
        setSTitle('');
        setSDesc('');
        setSStart(today);
        setSEnd(addDays(today, 14));
      }
    } else if (mode.kind === 'task') {
      if (mode.item) {
        setTGoalId(mode.item.goalId);
        setTSprintId(mode.item.sprintId);
        setTTitle(mode.item.title);
        setTNote(mode.item.note || '');
        setTKind(mode.item.kind);
        setTTarget(String(mode.item.targetValue));
        setTCurrent(String(mode.item.currentValue));
        setTUnit(mode.item.unitLabel || '');
        setTDiff(mode.item.difficulty);
        setTDue(mode.item.dueDate);
      } else {
        const defGoal = mode.goalId || goals.find((g) => g.status !== 'archived')?.id || goals[0]?.id || '';
        const goalSprints = sprints.filter((s) => s.goalId === defGoal && s.status !== 'archived');
        const defSprint = mode.sprintId || goalSprints[0]?.id || '';
        setTGoalId(defGoal);
        setTSprintId(defSprint);
        setTTitle('');
        setTNote('');
        setTKind('check');
        setTTarget('5');
        setTCurrent('0');
        setTUnit('');
        setTDiff('medium');
        setTDue(today);
        setIsRecurring(false);
        setRPattern('daily');
        setREveryN(2);
        setRStart(today);
        const spr = sprints.find((s) => s.id === defSprint);
        setREnd(spr && spr.endDate >= today ? spr.endDate : addDays(today, 13));
        setRWeekdays(lang === 'fa' ? [6, 0, 1, 2, 3] : [1, 2, 3, 4, 5]);
      }
    }
  }, [mode, goals, sprints, lang]);

  if (!mode) return null;

  const isEdit = Boolean(mode.item);
  const isArchivedItem =
    (mode.kind === 'goal' || mode.kind === 'sprint') && mode.item?.status === 'archived';
  const title =
    mode.kind === 'goal'
      ? isEdit ? t.edit + ' ' + t.goal : t.newGoal
      : mode.kind === 'sprint'
        ? isEdit ? t.edit + ' ' + t.sprint : t.newSprint
        : isEdit ? t.edit + ' ' + t.task : t.newTask;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr('');
    setSaving(true);
    try {
      if (mode.kind === 'goal') {
        if (!gTitle.trim()) {
          setFormErr(t.validationRequired);
          return;
        }
        if (gEnd < gStart) {
          setFormErr(t.validationDates);
          return;
        }
        if (mode.item) {
          await saveGoal({
            id: mode.item.id,
            title: gTitle,
            description: gDesc,
            horizon: mode.item.horizon,
            startDate: gStart,
            endDate: gEnd,
            categoryIds: [gCat],
            manualProgress: mode.item.manualProgress,
            progressMode: 'auto',
            status: mode.item.status,
          });
        } else {
          await createGoalSimple({
            title: gTitle,
            description: gDesc,
            categoryIds: [gCat],
            startDate: gStart,
            endDate: gEnd,
            templateId: gTemplate || undefined,
          });
        }
        onClose();
      } else if (mode.kind === 'sprint') {
        if (!sTitle.trim() || !sGoalId) {
          setFormErr(t.validationRequired);
          return;
        }
        if (sEnd < sStart) {
          setFormErr(t.validationDates);
          return;
        }
        await saveSprint({
          id: mode.item?.id,
          goalId: sGoalId,
          title: sTitle,
          description: sDesc,
          startDate: sStart,
          endDate: sEnd,
          order: mode.item?.order,
          status: mode.item?.status,
        });
        onClose();
      } else if (mode.kind === 'task') {
        if (!tTitle.trim() || !tGoalId || !tSprintId) {
          setFormErr(t.validationRequired);
          return;
        }
        const targetNum = tKind === 'check' ? 1 : Math.max(1, Number(tTarget) || 1);
        const curNum = Math.max(0, Math.min(targetNum, Number(tCurrent) || 0));

        if (!mode.item && isRecurring) {
          if (rEnd < rStart) {
            setFormErr(t.validationDates);
            return;
          }
          if (rPattern === 'weekdays' && rWeekdays.length === 0) {
            setFormErr(t.selectOneWeekday);
            return;
          }
          if (recurringPreviewDates.length === 0) {
            setFormErr(t.selectOneWeekday);
            return;
          }
          await createRecurringTasks(
            {
              goalId: tGoalId,
              sprintId: tSprintId,
              title: tTitle,
              note: tNote,
              kind: tKind,
              targetValue: targetNum,
              currentValue: 0,
              unitLabel: tUnit,
              difficulty: tDiff,
            },
            recurringPreviewDates
          );
          onClose();
          return;
        }

        if (mode.item?.seriesId && seriesScope === 'series') {
          await updateRecurringSeries(
            mode.item.seriesId,
            {
              sprintId: tSprintId,
              title: tTitle,
              note: tNote,
              kind: tKind,
              targetValue: targetNum,
              unitLabel: tUnit,
              difficulty: tDiff,
            },
            true
          );
          onClose();
          return;
        }

        await saveTask({
          id: mode.item?.id,
          goalId: tGoalId,
          sprintId: tSprintId,
          title: tTitle,
          note: tNote,
          kind: tKind,
          targetValue: targetNum,
          currentValue: curNum,
          unitLabel: tUnit,
          difficulty: tDiff,
          dueDate: tDue,
        });
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async () => {
    setSaving(true);
    try {
      if (mode.kind === 'goal' && mode.item) await duplicateGoal(mode.item);
      if (mode.kind === 'sprint' && mode.item) await duplicateSprint(mode.item);
      if (mode.kind === 'task' && mode.item) await duplicateTask(mode.item);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveToggle = async () => {
    setSaving(true);
    try {
      if (mode.kind === 'goal' && mode.item) {
        if (mode.item.status === 'archived') await restoreGoal(mode.item);
        else await archiveGoal(mode.item);
      }
      if (mode.kind === 'sprint' && mode.item) {
        if (mode.item.status === 'archived') await restoreSprint(mode.item);
        else await archiveSprint(mode.item);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      if (mode.kind === 'goal' && mode.item) await deleteGoalTree(mode.item.id);
      if (mode.kind === 'sprint' && mode.item) await deleteSprint(mode.item.id);
      if (mode.kind === 'task' && mode.item) {
        if (mode.item.seriesId && seriesScope === 'series') {
          await deleteRecurringSeries(mode.item.seriesId, true);
        } else {
          await deleteTask(mode.item.id);
        }
      }
      setConfirmDelete(false);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const availableSprints = sprints.filter((s) => s.goalId === tGoalId && s.status !== 'archived');

  return (
    <>
      <SheetModal
        open={Boolean(mode)}
        onClose={onClose}
        title={title}
        dir={dir}
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2">
            {isEdit ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label={t.delete}
                  title={t.delete}
                  className="min-h-[40px] px-3 rounded-full text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-500/10 inline-flex items-center gap-1"
                >
                  <Trash2 className="h-4 w-4" />
                  <span className="hidden sm:inline">{t.delete}</span>
                </button>
                {(mode.kind === 'goal' || mode.kind === 'sprint') && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleArchiveToggle()}
                    aria-label={isArchivedItem ? t.restore : t.archive}
                    title={isArchivedItem ? t.restore : t.archive}
                    className="min-h-[40px] px-3 rounded-full bg-elevated text-ink text-xs font-semibold hover:bg-amber-500/15 hover:text-amber-700 dark:hover:text-amber-300 inline-flex items-center gap-1 transition-colors"
                  >
                    {isArchivedItem ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                    <span className="hidden sm:inline">{isArchivedItem ? t.restore : t.archive}</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleDuplicate()}
                  aria-label={t.duplicate}
                  title={t.duplicate}
                  className="min-h-[40px] px-3 rounded-full bg-elevated text-ink text-xs font-semibold hover:bg-accent-soft hover:text-accent inline-flex items-center gap-1 transition-colors"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t.duplicate}</span>
                </button>
              </div>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-4 rounded-full text-sm font-medium text-ink-secondary hover:bg-elevated"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                form="simple-entity-form"
                disabled={saving}
                className="min-h-[42px] px-6 rounded-full bg-accent text-on-accent text-sm font-semibold hover:bg-accent-hover disabled:opacity-60 transition-colors"
              >
                {isEdit ? t.save : t.create}
              </button>
            </div>
          </div>
        }
      >
        <form id="simple-entity-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formErr && (
            <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 px-4 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
              {formErr}
            </div>
          )}

          {/* GOAL FORM */}
          {mode.kind === 'goal' && (
            <>
              {!isEdit && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-ink-secondary">{t.starterTemplateTitle}</div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setGTemplate('')}
                      className={`min-h-[34px] px-3.5 rounded-full text-xs font-semibold border transition-all ${
                        gTemplate === ''
                          ? 'bg-accent text-on-accent border-accent'
                          : 'bg-elevated/60 border-line text-ink-secondary'
                      }`}
                    >
                      {t.noTemplate}
                    </button>
                    {GOAL_TEMPLATES.map((tpl) => {
                      const active = gTemplate === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => {
                            setGTemplate(tpl.id);
                            setGTitle(lang === 'fa' ? tpl.titleFa : tpl.titleEn);
                            setGCat(tpl.categoryId);
                          }}
                          className={`min-h-[34px] px-3.5 rounded-full text-xs font-semibold border inline-flex items-center gap-1 transition-all ${
                            active
                              ? 'bg-accent text-on-accent border-accent'
                              : 'bg-elevated/60 border-line text-ink-secondary hover:border-accent/40'
                          }`}
                        >
                          <Sparkles className="h-3 w-3" />
                          <span>{lang === 'fa' ? tpl.titleFa : tpl.titleEn}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink-secondary" htmlFor="g-title">
                  {t.titleLabel}
                </label>
                <input
                  id="g-title"
                  type="text"
                  maxLength={120}
                  value={gTitle}
                  onChange={(e) => setGTitle(e.target.value)}
                  placeholder={lang === 'fa' ? 'مثلاً: پس‌انداز ۵۰ میلیون تومان' : 'e.g., Save $5,000'}
                  className="w-full min-h-[46px] rounded-full border border-line bg-elevated/55 px-4 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink-secondary" htmlFor="g-desc">
                  {t.noteLabel}
                </label>
                <textarea
                  id="g-desc"
                  rows={2}
                  maxLength={500}
                  value={gDesc}
                  onChange={(e) => setGDesc(e.target.value)}
                  placeholder={t.descriptionLabel}
                  className="w-full rounded-2xl border border-line bg-elevated/55 px-4 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent resize-none"
                />
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-ink-secondary">{t.category}</div>
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => {
                    const active = gCat === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setGCat(cat.id)}
                        className={`min-h-[36px] px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border transition-all ${
                          active
                            ? 'text-white border-transparent shadow-xs'
                            : 'bg-surface border-line text-ink-secondary hover:bg-elevated'
                        }`}
                        style={active ? { backgroundColor: cat.color } : undefined}
                      >
                        <CategoryIcon name={cat.icon} color={active ? '#ffffff' : cat.color} className="h-3.5 w-3.5" />
                        <span>{getCategoryLabel(cat, lang)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <BilingualDatePicker label={t.startDateLabel} value={gStart} onChange={setGStart} />
                <BilingualDatePicker label={t.endDateLabel} value={gEnd} onChange={setGEnd} />
              </div>
            </>
          )}

          {/* SPRINT FORM */}
          {mode.kind === 'sprint' && (
            <>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink-secondary" htmlFor="s-goal">
                  {t.selectGoalLabel}
                </label>
                <select
                  id="s-goal"
                  value={sGoalId}
                  onChange={(e) => setSGoalId(e.target.value)}
                  className="w-full min-h-[46px] rounded-full border border-line bg-elevated/55 px-4 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  {goals.filter((g) => g.status !== 'archived' || g.id === sGoalId).map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink-secondary" htmlFor="s-title">
                  {t.titleLabel}
                </label>
                <input
                  id="s-title"
                  type="text"
                  maxLength={120}
                  value={sTitle}
                  onChange={(e) => setSTitle(e.target.value)}
                  placeholder={lang === 'fa' ? 'مثلاً: اسپرینت ۲: اجرای برنامه' : 'e.g., Sprint 2: Execution'}
                  className="w-full min-h-[46px] rounded-full border border-line bg-elevated/55 px-4 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink-secondary" htmlFor="s-desc">
                  {t.noteLabel}
                </label>
                <textarea
                  id="s-desc"
                  rows={2}
                  maxLength={400}
                  value={sDesc}
                  onChange={(e) => setSDesc(e.target.value)}
                  placeholder={t.sprintNotePlaceholder}
                  className="w-full rounded-2xl border border-line bg-elevated/55 px-4 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <BilingualDatePicker label={t.startDateLabel} value={sStart} onChange={setSStart} />
                <BilingualDatePicker label={t.endDateLabel} value={sEnd} onChange={setSEnd} />
              </div>
            </>
          )}

          {/* TASK FORM */}
          {mode.kind === 'task' && (
            <>
              {/* Recurring Series Scope Selector when editing an existing member */}
              {isEdit && editingTaskSeriesId && (
                <div className="rounded-2xl border border-accent/30 bg-accent-soft/45 p-3 space-y-2">
                  <div className="text-[11px] font-bold text-accent inline-flex items-center gap-1.5">
                    <Repeat className="h-3.5 w-3.5" />
                    <span>{t.editScopeLabel}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-surface/80 border border-line">
                    <button
                      type="button"
                      onClick={() => setSeriesScope('single')}
                      className={`min-h-[34px] rounded-full text-[11px] font-semibold transition-all ${
                        seriesScope === 'single' ? 'bg-accent text-on-accent shadow-xs' : 'text-ink-secondary'
                      }`}
                    >
                      {t.onlyThisTask}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSeriesScope('series')}
                      className={`min-h-[34px] rounded-full text-[11px] font-semibold transition-all tabular-nums ${
                        seriesScope === 'series' ? 'bg-accent text-on-accent shadow-xs' : 'text-ink-secondary'
                      }`}
                    >
                      {t.entireSeries} ({formatNumberLocale(seriesRemainingCount, lang, 0)})
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink-secondary" htmlFor="t-goal">
                    {t.selectGoalLabel}
                  </label>
                  <select
                    id="t-goal"
                    value={tGoalId}
                    onChange={(e) => {
                      const gid = e.target.value;
                      setTGoalId(gid);
                      const firstSpr = sprints.find((s) => s.goalId === gid && s.status !== 'archived');
                      setTSprintId(firstSpr?.id || '');
                    }}
                    className="w-full min-h-[44px] rounded-full border border-line bg-elevated/55 px-4 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                  >
                    {goals.filter((g) => g.status !== 'archived' || g.id === tGoalId).map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink-secondary" htmlFor="t-sprint">
                    {t.selectSprintLabel}
                  </label>
                  <select
                    id="t-sprint"
                    value={tSprintId}
                    onChange={(e) => setTSprintId(e.target.value)}
                    className="w-full min-h-[44px] rounded-full border border-line bg-elevated/55 px-4 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                  >
                    {availableSprints.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink-secondary" htmlFor="t-title">
                  {t.titleLabel}
                </label>
                <input
                  id="t-title"
                  type="text"
                  maxLength={160}
                  value={tTitle}
                  onChange={(e) => setTTitle(e.target.value)}
                  placeholder={t.quickTaskPlaceholder}
                  className="w-full min-h-[46px] rounded-full border border-line bg-elevated/55 px-4 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink-secondary" htmlFor="t-note">
                  {t.noteLabel}
                </label>
                <textarea
                  id="t-note"
                  rows={2}
                  maxLength={400}
                  value={tNote}
                  onChange={(e) => setTNote(e.target.value)}
                  placeholder={t.taskNotePlaceholder}
                  className="w-full rounded-2xl border border-line bg-elevated/55 px-4 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent resize-none"
                />
              </div>

              {/* 2-Choice Task Kind Pill Bar */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-elevated/80 border border-line">
                <button
                  type="button"
                  onClick={() => setTKind('check')}
                  className={`min-h-[40px] rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
                    tKind === 'check' ? 'bg-accent text-on-accent shadow-xs' : 'text-ink-secondary'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{t.taskKindCheck}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTKind('progress')}
                  className={`min-h-[40px] rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
                    tKind === 'progress' ? 'bg-accent text-on-accent shadow-xs' : 'text-ink-secondary'
                  }`}
                >
                  <span>{t.taskKindProgress}</span>
                </button>
              </div>

              {tKind === 'progress' && (
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-ink-secondary" htmlFor="t-cur">
                      {t.currentValueLabel}
                    </label>
                    <input
                      id="t-cur"
                      type="number"
                      min="0"
                      value={tCurrent}
                      onChange={(e) => setTCurrent(e.target.value)}
                      className="w-full min-h-[42px] rounded-full border border-line bg-elevated/55 px-3 text-sm tabular-nums text-ink text-center"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-ink-secondary" htmlFor="t-tgt">
                      {t.targetValueLabel}
                    </label>
                    <input
                      id="t-tgt"
                      type="number"
                      min="1"
                      value={tTarget}
                      onChange={(e) => setTTarget(e.target.value)}
                      className="w-full min-h-[42px] rounded-full border border-line bg-elevated/55 px-3 text-sm tabular-nums text-ink text-center"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-ink-secondary" htmlFor="t-unit">
                      {t.unitTypeLabel}
                    </label>
                    <input
                      id="t-unit"
                      type="text"
                      maxLength={24}
                      value={tUnit}
                      onChange={(e) => setTUnit(e.target.value)}
                      placeholder={lang === 'fa' ? 'ساعت' : 'hrs'}
                      className="w-full min-h-[42px] rounded-full border border-line bg-elevated/55 px-3 text-sm text-ink text-center"
                    />
                  </div>
                </div>
              )}

              {/* Difficulty / XP Pills */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-ink-secondary">{t.difficultyLabel}</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'easy' as const, label: t.diffEasy },
                      { id: 'medium' as const, label: t.diffMedium },
                      { id: 'hard' as const, label: t.diffHard },
                    ] as const
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setTDiff(d.id)}
                      className={`min-h-[42px] rounded-full border text-xs font-semibold flex flex-col items-center justify-center transition-all ${
                        tDiff === d.id
                          ? 'bg-accent-soft border-accent text-accent'
                          : 'bg-surface border-line text-ink-secondary'
                      }`}
                    >
                      <span>{d.label}</span>
                      <span className="text-[10px] opacity-80 tabular-nums">
                        +{formatNumberLocale(DIFFICULTY_XP[d.id], lang, 0)} XP
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* One-Time vs Recurring Series (New Task Only) */}
              {!isEdit ? (
                <div className="space-y-3 rounded-3xl border border-line bg-elevated/35 p-4">
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-surface/80 border border-line">
                    <button
                      type="button"
                      onClick={() => setIsRecurring(false)}
                      className={`min-h-[36px] rounded-full text-xs font-semibold transition-all ${
                        !isRecurring ? 'bg-accent text-on-accent shadow-xs' : 'text-ink-secondary'
                      }`}
                    >
                      {t.repeatOnce}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsRecurring(true)}
                      className={`min-h-[36px] rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
                        isRecurring ? 'bg-accent text-on-accent shadow-xs' : 'text-ink-secondary'
                      }`}
                    >
                      <Repeat className="h-3.5 w-3.5" />
                      <span>{t.repeatSeries}</span>
                    </button>
                  </div>

                  {!isRecurring ? (
                    <BilingualDatePicker label={t.dueDateLabel} value={tDue} onChange={setTDue} />
                  ) : (
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold text-ink-secondary">
                          {t.repeatPatternLabel}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          {(
                            [
                              { id: 'daily' as const, label: t.patternDaily },
                              { id: 'every_n' as const, label: t.patternEveryN },
                              { id: 'weekdays' as const, label: t.patternWeekdays },
                              { id: 'weekly' as const, label: t.patternWeekly },
                            ] as const
                          ).map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setRPattern(p.id)}
                              className={`min-h-[34px] px-2.5 rounded-full text-[11px] font-semibold border transition-all whitespace-nowrap ${
                                rPattern === p.id
                                  ? 'bg-accent-soft border-accent text-accent'
                                  : 'bg-surface border-line text-ink-secondary'
                              }`}
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {rPattern === 'every_n' && (
                        <div className="flex items-center gap-2 text-xs font-medium text-ink">
                          <span>{t.everyNDaysPrefix}</span>
                          <input
                            type="number"
                            min={2}
                            max={30}
                            value={rEveryN}
                            onChange={(e) => setREveryN(Math.max(2, Math.min(30, Number(e.target.value) || 2)))}
                            className="w-16 min-h-[36px] rounded-full border border-line bg-surface px-3 text-center tabular-nums"
                          />
                          <span>{t.everyNDaysSuffix}</span>
                        </div>
                      )}

                      {rPattern === 'weekdays' && (
                        <div className="flex flex-wrap gap-1.5">
                          {(lang === 'fa' ? WEEKDAY_OPTIONS_FA : WEEKDAY_OPTIONS_EN).map((wd) => {
                            const selected = rWeekdays.includes(wd.day);
                            return (
                              <button
                                key={wd.day}
                                type="button"
                                onClick={() =>
                                  setRWeekdays((prev) =>
                                    prev.includes(wd.day)
                                      ? prev.filter((x) => x !== wd.day)
                                      : [...prev, wd.day]
                                  )
                                }
                                className={`h-9 min-w-[38px] px-2.5 rounded-full text-xs font-bold border transition-all ${
                                  selected
                                    ? 'bg-accent text-on-accent border-accent shadow-xs'
                                    : 'bg-surface text-ink-secondary border-line hover:border-accent/40'
                                }`}
                              >
                                {wd.label}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-3">
                        <BilingualDatePicker label={t.startDateLabel} value={rStart} onChange={setRStart} />
                        <BilingualDatePicker label={t.endDateLabel} value={rEnd} onChange={setREnd} />
                      </div>

                      <div className="flex items-center justify-between gap-2 rounded-full bg-accent-soft/60 border border-accent/25 px-3.5 py-2 text-[11px] font-semibold text-accent">
                        <span className="tabular-nums">
                          {t.previewTasksCountPrefix} {formatNumberLocale(recurringPreviewDates.length, lang, 0)}
                        </span>
                        <span className="text-[10px] opacity-80">{t.previewMaxCapHint}</span>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                seriesScope === 'single' && (
                  <BilingualDatePicker label={t.dueDateLabel} value={tDue} onChange={setTDue} />
                )
              )}
            </>
          )}
        </form>
      </SheetModal>

      <ConfirmDialog
        open={confirmDelete}
        title={t.deleteConfirmTitle}
        description={
          mode.kind === 'task' && editingTaskSeriesId && seriesScope === 'series'
            ? `${t.deleteScopeLabel}: ${t.entireSeries} (${formatNumberLocale(seriesRemainingCount, lang, 0)})`
            : mode.kind === 'goal' || mode.kind === 'sprint'
              ? t.deletePermanentDesc
              : t.deleteConfirmDesc
        }
        confirmLabel={t.deletePermanent}
        cancelLabel={t.cancel}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
};
