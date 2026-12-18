import React, { useEffect, useState } from 'react';
import { Check, Sparkles, Trash2 } from 'lucide-react';
import { useGoalTree } from '../../hooks/useGoalTree';
import { usePreferences } from '../../hooks/usePreferences';
import { useWorkspace } from '../../hooks/useWorkspace';
import { addDays, formatNumberLocale, todayDateKey } from '../../lib/calendar';
import { DIFFICULTY_XP, GOAL_TEMPLATES } from '../../lib/gamification';
import { getCategoryLabel } from '../../lib/i18n';
import type { Goal, Sprint, TaskDifficulty, TaskItem, TaskKind } from '../../lib/types';
import { BilingualDatePicker } from '../ui/BilingualDatePicker';
import { CategoryIcon, ConfirmDialog, SheetModal } from '../ui/Primitives';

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
  const { categories, goals, saveGoal, deleteGoal } = useWorkspace();
  const {
    sprints,
    createGoalSimple,
    saveSprint,
    deleteSprint,
    saveTask,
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
  const [sStart, setSStart] = useState(todayDateKey());
  const [sEnd, setSEnd] = useState(addDays(todayDateKey(), 14));

  // Task fields
  const [tGoalId, setTGoalId] = useState('');
  const [tSprintId, setTSprintId] = useState('');
  const [tTitle, setTTitle] = useState('');
  const [tKind, setTKind] = useState<TaskKind>('check');
  const [tTarget, setTTarget] = useState('5');
  const [tCurrent, setTCurrent] = useState('0');
  const [tUnit, setTUnit] = useState('');
  const [tDiff, setTDiff] = useState<TaskDifficulty>('medium');
  const [tDue, setTDue] = useState(todayDateKey());

  useEffect(() => {
    setFormErr('');
    setConfirmDelete(false);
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
        setSStart(mode.item.startDate);
        setSEnd(mode.item.endDate);
      } else {
        const defGoal = mode.goalId || goals[0]?.id || '';
        setSGoalId(defGoal);
        setSTitle('');
        setSStart(today);
        setSEnd(addDays(today, 14));
      }
    } else if (mode.kind === 'task') {
      if (mode.item) {
        setTGoalId(mode.item.goalId);
        setTSprintId(mode.item.sprintId);
        setTTitle(mode.item.title);
        setTKind(mode.item.kind);
        setTTarget(String(mode.item.targetValue));
        setTCurrent(String(mode.item.currentValue));
        setTUnit(mode.item.unitLabel || '');
        setTDiff(mode.item.difficulty);
        setTDue(mode.item.dueDate);
      } else {
        const defGoal = mode.goalId || goals[0]?.id || '';
        const goalSprints = sprints.filter((s) => s.goalId === defGoal);
        const defSprint = mode.sprintId || goalSprints[0]?.id || '';
        setTGoalId(defGoal);
        setTSprintId(defSprint);
        setTTitle('');
        setTKind('check');
        setTTarget('5');
        setTCurrent('0');
        setTUnit('');
        setTDiff('medium');
        setTDue(today);
      }
    }
  }, [mode, goals, sprints]);

  if (!mode) return null;

  const isEdit = Boolean(mode.item);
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
        await saveTask({
          id: mode.item?.id,
          goalId: tGoalId,
          sprintId: tSprintId,
          title: tTitle,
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

  const handleDelete = async () => {
    setSaving(true);
    try {
      if (mode.kind === 'goal' && mode.item) await deleteGoal(mode.item.id);
      if (mode.kind === 'sprint' && mode.item) await deleteSprint(mode.item.id);
      if (mode.kind === 'task' && mode.item) await deleteTask(mode.item.id);
      setConfirmDelete(false);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const availableSprints = sprints.filter((s) => s.goalId === tGoalId);

  return (
    <>
      <SheetModal
        open={Boolean(mode)}
        onClose={onClose}
        title={title}
        dir={dir}
        footer={
          <div className="flex items-center justify-between gap-2">
            {isEdit ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="min-h-[44px] px-4 rounded-full text-rose-600 dark:text-rose-400 text-sm font-medium hover:bg-rose-500/10 inline-flex items-center gap-1.5"
              >
                <Trash2 className="h-4 w-4" />
                <span>{t.delete}</span>
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-full text-sm font-medium text-ink-secondary hover:bg-elevated"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                form="simple-entity-form"
                disabled={saving}
                className="min-h-[44px] px-6 rounded-full bg-accent text-on-accent text-sm font-semibold hover:bg-accent-hover disabled:opacity-60 transition-colors"
              >
                {isEdit ? t.save : t.create}
              </button>
            </div>
          </div>
        }
      >
        <form id="simple-entity-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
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
                  className="w-full min-h-[46px] rounded-full border border-line bg-elevated/50 px-4 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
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
                  className="w-full min-h-[46px] rounded-full border border-line bg-elevated/50 px-4 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  {goals.filter((g) => g.status !== 'archived').map((g) => (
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
                  className="w-full min-h-[46px] rounded-full border border-line bg-elevated/50 px-4 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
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
                      const firstSpr = sprints.find((s) => s.goalId === gid);
                      setTSprintId(firstSpr?.id || '');
                    }}
                    className="w-full min-h-[44px] rounded-full border border-line bg-elevated/50 px-4 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                  >
                    {goals.filter((g) => g.status !== 'archived').map((g) => (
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
                    className="w-full min-h-[44px] rounded-full border border-line bg-elevated/50 px-4 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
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
                  className="w-full min-h-[46px] rounded-full border border-line bg-elevated/50 px-4 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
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
                      className="w-full min-h-[42px] rounded-full border border-line bg-elevated/50 px-3 text-sm tabular-nums text-ink text-center"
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
                      className="w-full min-h-[42px] rounded-full border border-line bg-elevated/50 px-3 text-sm tabular-nums text-ink text-center"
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
                      className="w-full min-h-[42px] rounded-full border border-line bg-elevated/50 px-3 text-sm text-ink text-center"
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

              <BilingualDatePicker label={t.dueDateLabel} value={tDue} onChange={setTDue} />
            </>
          )}
        </form>
      </SheetModal>

      <ConfirmDialog
        open={confirmDelete}
        title={t.deleteConfirmTitle}
        description={t.deleteConfirmDesc}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
};
