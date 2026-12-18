import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { usePreferences } from '../../hooks/usePreferences';
import { useWorkspace } from '../../hooks/useWorkspace';
import { addDays, todayDateKey } from '../../lib/calendar';
import { getCategoryLabel } from '../../lib/i18n';
import type {
  EntityKind,
  Goal,
  HorizonType,
  KPI,
  KpiCadence,
  KpiDirection,
  LinkRelation,
  RecurrenceType,
  TargetItem,
  UnitType,
} from '../../lib/types';
import { VALIDATION } from '../../lib/validation';
import { BilingualDatePicker } from '../ui/BilingualDatePicker';
import { ConfirmDialog, SheetModal } from '../ui/Primitives';

export type EntityFormMode =
  | { kind: 'goal'; item?: Goal }
  | { kind: 'target'; item?: TargetItem }
  | { kind: 'kpi'; item?: KPI }
  | { kind: 'link' }
  | null;

interface EntityFormSheetProps {
  mode: EntityFormMode;
  onChangeKind?: (kind: 'goal' | 'target' | 'kpi' | 'link') => void;
  onClose: () => void;
}

export const EntityFormSheet: React.FC<EntityFormSheetProps> = ({ mode, onChangeKind, onClose }) => {
  const { t, lang, dir, defaultCurrency } = usePreferences();
  const {
    categories,
    goals,
    targets,
    kpis,
    links,
    saveGoal,
    deleteGoal,
    saveTarget,
    deleteTarget,
    saveKpi,
    deleteKpi,
    saveLink,
  } = useWorkspace();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState(todayDateKey());
  const [endDate, setEndDate] = useState(addDays(todayDateKey(), 30));
  const [categoryIds, setCategoryIds] = useState<string[]>(['financial']);
  const [status, setStatus] = useState<'active' | 'completed' | 'archived'>('active');

  // Goal specific
  const [horizon, setHorizon] = useState<HorizonType>('monthly');
  const [progressMode, setProgressMode] = useState<'auto' | 'manual'>('auto');
  const [manualProgress, setManualProgress] = useState('0');

  // Target specific
  const [recurrence, setRecurrence] = useState<RecurrenceType>('daily');
  const [targetUnitType, setTargetUnitType] = useState<TargetItem['unitType']>('count');

  // KPI / Target shared numeric
  const [unitType, setUnitType] = useState<UnitType>('currency');
  const [unitLabel, setUnitLabel] = useState(defaultCurrency);
  const [direction, setDirection] = useState<KpiDirection>('increase');
  const [startValue, setStartValue] = useState('0');
  const [currentValue, setCurrentValue] = useState('0');
  const [targetValue, setTargetValue] = useState('100');
  const [cadence, setCadence] = useState<KpiCadence>('weekly');
  const [linkedGoalIds, setLinkedGoalIds] = useState<string[]>([]);

  // Link form specific
  const [srcRef, setSrcRef] = useState('');
  const [dstRef, setDstRef] = useState('');
  const [weight, setWeight] = useState('1');
  const [relation, setRelation] = useState<LinkRelation>('supports');

  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isEditing = Boolean(
    (mode?.kind === 'goal' && mode.item) ||
    (mode?.kind === 'target' && mode.item) ||
    (mode?.kind === 'kpi' && mode.item)
  );

  useEffect(() => {
    setErrorMsg('');
    setConfirmDelete(false);
    if (!mode) return;

    const today = todayDateKey();

    if (mode.kind === 'goal') {
      if (mode.item) {
        setTitle(mode.item.title);
        setDescription(mode.item.description);
        setHorizon(mode.item.horizon);
        setStartDate(mode.item.startDate);
        setEndDate(mode.item.endDate);
        setCategoryIds(mode.item.categoryIds);
        setProgressMode(mode.item.progressMode);
        setManualProgress(String(mode.item.manualProgress));
        setStatus(mode.item.status);
      } else {
        setTitle('');
        setDescription('');
        setHorizon('quarterly');
        setStartDate(today);
        setEndDate(addDays(today, 90));
        setCategoryIds(['financial']);
        setProgressMode('auto');
        setManualProgress('0');
        setStatus('active');
      }
    } else if (mode.kind === 'target') {
      if (mode.item) {
        setTitle(mode.item.title);
        setDescription(mode.item.description);
        setRecurrence(mode.item.recurrence);
        setTargetUnitType(mode.item.unitType);
        setUnitLabel(mode.item.unitLabel);
        setTargetValue(String(mode.item.targetValue));
        setCurrentValue(String(mode.item.currentValue));
        setStartDate(mode.item.startDate);
        setEndDate(mode.item.endDate);
        setCategoryIds(mode.item.categoryIds);
        setStatus(mode.item.status);
        setLinkedGoalIds(
          links
            .filter((l) => l.sourceType === 'target' && l.sourceId === mode.item?.id && l.targetType === 'goal')
            .map((l) => l.targetId)
        );
      } else {
        setTitle('');
        setDescription('');
        setRecurrence('daily');
        setTargetUnitType('count');
        setUnitLabel('');
        setTargetValue('1');
        setCurrentValue('0');
        setStartDate(today);
        setEndDate(addDays(today, 30));
        setCategoryIds(['work']);
        setStatus('active');
        setLinkedGoalIds(goals[0] ? [goals[0].id] : []);
      }
    } else if (mode.kind === 'kpi') {
      if (mode.item) {
        setTitle(mode.item.title);
        setDescription(mode.item.description);
        setUnitType(mode.item.unitType);
        setUnitLabel(mode.item.unitLabel);
        setDirection(mode.item.direction);
        setStartValue(String(mode.item.startValue));
        setCurrentValue(String(mode.item.currentValue));
        setTargetValue(String(mode.item.targetValue));
        setStartDate(mode.item.startDate);
        setEndDate(mode.item.endDate);
        setCadence(mode.item.cadence);
        setCategoryIds(mode.item.categoryIds);
        setStatus(mode.item.status);
        setLinkedGoalIds(
          links
            .filter((l) => l.sourceType === 'kpi' && l.sourceId === mode.item?.id && l.targetType === 'goal')
            .map((l) => l.targetId)
        );
      } else {
        setTitle('');
        setDescription('');
        setUnitType('currency');
        setUnitLabel(defaultCurrency);
        setDirection('increase');
        setStartValue('0');
        setCurrentValue('0');
        setTargetValue('100');
        setStartDate(today);
        setEndDate(addDays(today, 60));
        setCadence('weekly');
        setCategoryIds(['financial']);
        setStatus('active');
        setLinkedGoalIds(goals[0] ? [goals[0].id] : []);
      }
    } else if (mode.kind === 'link') {
      const firstKpi = kpis[0];
      const firstGoal = goals[0];
      setSrcRef(firstKpi ? `kpi:${firstKpi.id}` : targets[0] ? `target:${targets[0].id}` : '');
      setDstRef(firstGoal ? `goal:${firstGoal.id}` : '');
      setWeight('1');
      setRelation('drives');
    }
  }, [mode]); // Intentionally reset only when mode changes

  const toggleCat = (id: string) => {
    setCategoryIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((c) => c !== id)
          : prev
        : prev.length < VALIDATION.maxCategoriesPerItem
          ? [...prev, id]
          : prev
    );
  };

  const toggleGoalLink = (gid: string) => {
    setLinkedGoalIds((prev) => (prev.includes(gid) ? prev.filter((x) => x !== gid) : [...prev, gid]));
  };

  const allEntityOptions: Array<{ ref: string; label: string }> = [
    ...goals.map((g) => ({ ref: `goal:${g.id}`, label: `${t.goal}: ${g.title}` })),
    ...kpis.map((k) => ({ ref: `kpi:${k.id}`, label: `${t.kpi}: ${k.title}` })),
    ...targets.map((ti) => ({ ref: `target:${ti.id}`, label: `${t.target}: ${ti.title}` })),
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mode) return;
    setErrorMsg('');

    if (mode.kind === 'link') {
      if (!srcRef || !dstRef || srcRef === dstRef) {
        setErrorMsg(t.validationRequired);
        return;
      }
      const [sType, sId] = srcRef.split(':') as [EntityKind, string];
      const [dType, dId] = dstRef.split(':') as [EntityKind, string];
      setSaving(true);
      try {
        await saveLink({
          sourceType: sType,
          sourceId: sId,
          targetType: dType,
          targetId: dId,
          weight: Number(weight) || 1,
          relation,
        });
        onClose();
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!title.trim()) {
      setErrorMsg(t.validationRequired);
      return;
    }
    if (endDate < startDate) {
      setErrorMsg(t.validationDates);
      return;
    }
    if (categoryIds.length === 0) {
      setErrorMsg(t.validationCategories);
      return;
    }
    if (mode.kind === 'kpi' && Number(startValue) === Number(targetValue)) {
      setErrorMsg(t.validationTargetEqStart);
      return;
    }

    setSaving(true);
    try {
      if (mode.kind === 'goal') {
        await saveGoal({
          id: mode.item?.id,
          title,
          description,
          horizon,
          startDate,
          endDate,
          categoryIds,
          manualProgress: Number(manualProgress) || 0,
          progressMode,
          status,
        });
      } else if (mode.kind === 'target') {
        await saveTarget({
          id: mode.item?.id,
          title,
          description,
          recurrence,
          targetValue: Number(targetValue) || 1,
          currentValue: Number(currentValue) || 0,
          unitType: targetUnitType,
          unitLabel,
          startDate,
          endDate,
          categoryIds,
          status,
          linkedGoalIds,
        });
      } else if (mode.kind === 'kpi') {
        await saveKpi({
          id: mode.item?.id,
          title,
          description,
          unitType,
          unitLabel,
          direction,
          startValue: Number(startValue) || 0,
          currentValue: Number(currentValue) || 0,
          targetValue: Number(targetValue) || 100,
          startDate,
          endDate,
          cadence,
          categoryIds,
          status,
          linkedGoalIds,
        });
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!mode || mode.kind === 'link' || !mode.item) return;
    if (mode.kind === 'goal') await deleteGoal(mode.item.id);
    if (mode.kind === 'target') await deleteTarget(mode.item.id);
    if (mode.kind === 'kpi') await deleteKpi(mode.item.id);
    setConfirmDelete(false);
    onClose();
  };

  const sheetTitle = !mode
    ? ''
    : mode.kind === 'link'
      ? t.addLink
      : mode.kind === 'goal'
        ? mode.item ? `${t.edit} · ${t.goal}` : t.addGoal
        : mode.kind === 'target'
          ? mode.item ? `${t.edit} · ${t.target}` : t.addTarget
          : mode.item ? `${t.edit} · ${t.kpi}` : t.addKpi;

  return (
    <>
      <SheetModal
        open={Boolean(mode)}
        onClose={onClose}
        title={sheetTitle}
        dir={dir}
        footer={
          <div className="flex items-center gap-2.5">
            {isEditing && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
                aria-label={t.delete}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl border border-line text-sm font-medium text-ink-secondary hover:bg-elevated transition-colors"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              form="entity-form"
              disabled={saving}
              className="flex-1 min-h-[44px] rounded-xl bg-accent text-on-accent text-sm font-semibold hover:bg-accent-hover disabled:opacity-60 transition-colors"
            >
              {saving ? '...' : t.save}
            </button>
          </div>
        }
      >
        {mode && (
          <form id="entity-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {/* Switcher when creating a brand new item */}
            {!isEditing && onChangeKind && (
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-elevated">
                {(['goal', 'kpi', 'target', 'link'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => onChangeKind(k)}
                    className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      mode.kind === k ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary'
                    }`}
                  >
                    {k === 'goal' ? t.goal : k === 'kpi' ? t.kpi : k === 'target' ? t.target : t.link}
                  </button>
                ))}
              </div>
            )}

            {/* Clear Explanation of Selected Type */}
            <div className="rounded-2xl bg-accent-soft/60 border border-accent/20 px-3.5 py-2.5 space-y-0.5">
              <div className="text-xs font-semibold text-accent">
                {mode.kind === 'goal'
                  ? t.goal
                  : mode.kind === 'kpi'
                    ? t.kpi
                    : mode.kind === 'target'
                      ? t.target
                      : t.link}
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">
                {mode.kind === 'goal'
                  ? t.goalExplain
                  : mode.kind === 'kpi'
                    ? t.kpiExplain
                    : mode.kind === 'target'
                      ? t.targetExplain
                      : t.linkExplain}
              </p>
              <p className="text-[11px] text-ink-muted">
                {mode.kind === 'goal'
                  ? t.goalExample
                  : mode.kind === 'kpi'
                    ? t.kpiExample
                    : mode.kind === 'target'
                      ? t.targetExample
                      : t.linkExample}
              </p>
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                {errorMsg}
              </div>
            )}

            {mode.kind === 'link' ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">{t.goal} / KPI / {t.target} (1)</label>
                  <select
                    value={srcRef}
                    onChange={(e) => setSrcRef(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                  >
                    <option value="">—</option>
                    {allEntityOptions.map((opt) => (
                      <option key={opt.ref} value={opt.ref}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">{t.connectedTo}</label>
                  <select
                    value={dstRef}
                    onChange={(e) => setDstRef(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                  >
                    <option value="">—</option>
                    {allEntityOptions.map((opt) => (
                      <option key={opt.ref} value={opt.ref}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1.5">{t.link}</label>
                    <select
                      value={relation}
                      onChange={(e) => setRelation(e.target.value as LinkRelation)}
                      className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                    >
                      <option value="drives">{t.drives}</option>
                      <option value="supports">{t.supports}</option>
                      <option value="tracks">{t.tracks}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1.5">{t.weight}</label>
                    <input
                      type="number"
                      min="0.1"
                      max="10"
                      step="0.5"
                      dir="ltr"
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    {t.titleLabel} *
                  </label>
                  <input
                    type="text"
                    maxLength={VALIDATION.maxTitle}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    {t.descriptionLabel}
                  </label>
                  <textarea
                    rows={2}
                    maxLength={mode.kind === 'goal' ? VALIDATION.maxGoalDesc : VALIDATION.maxDesc}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-xl border border-line bg-surface p-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent resize-none"
                  />
                </div>

                {/* Categories Multi-Select */}
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-2">
                    {t.categoriesLabel}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {categories.map((cat) => {
                      const active = categoryIds.includes(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => toggleCat(cat.id)}
                          className={`min-h-[36px] px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                            active
                              ? 'border-transparent text-white'
                              : 'border-line bg-surface text-ink-secondary hover:bg-elevated'
                          }`}
                          style={active ? { backgroundColor: cat.color } : undefined}
                        >
                          {getCategoryLabel(cat, lang)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dates (Jalali in Persian, Gregorian in English) */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                      {t.startDateLabel}
                    </label>
                    <BilingualDatePicker
                      value={startDate}
                      onChange={setStartDate}
                      label={t.startDateLabel}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                      {t.endDateLabel}
                    </label>
                    <BilingualDatePicker
                      value={endDate}
                      onChange={setEndDate}
                      label={t.endDateLabel}
                    />
                  </div>
                </div>

                {/* Goal fields */}
                {mode.kind === 'goal' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                          {t.horizonLabel}
                        </label>
                        <select
                          value={horizon}
                          onChange={(e) => setHorizon(e.target.value as HorizonType)}
                          className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                        >
                          <option value="weekly">{t.weekly}</option>
                          <option value="monthly">{t.monthly}</option>
                          <option value="quarterly">{t.quarterly}</option>
                          <option value="yearly">{t.yearly}</option>
                          <option value="custom">{t.custom}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                          {t.progressModeLabel}
                        </label>
                        <select
                          value={progressMode}
                          onChange={(e) => setProgressMode(e.target.value as 'auto' | 'manual')}
                          className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                        >
                          <option value="auto">{t.progressAuto}</option>
                          <option value="manual">{t.progressManual}</option>
                        </select>
                      </div>
                    </div>
                    {progressMode === 'manual' && (
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                          {t.manualProgressLabel} ({manualProgress}%)
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={manualProgress}
                          onChange={(e) => setManualProgress(e.target.value)}
                          className="w-full accent-[var(--accent-main)]"
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Target fields */}
                {mode.kind === 'target' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                          {t.recurrenceLabel}
                        </label>
                        <select
                          value={recurrence}
                          onChange={(e) => setRecurrence(e.target.value as RecurrenceType)}
                          className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                        >
                          <option value="daily">{t.daily}</option>
                          <option value="weekly">{t.weekly}</option>
                          <option value="monthly">{t.monthly}</option>
                          <option value="once">{t.once}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                          {t.unitTypeLabel}
                        </label>
                        <select
                          value={targetUnitType}
                          onChange={(e) => setTargetUnitType(e.target.value as TargetItem['unitType'])}
                          className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                        >
                          <option value="count">{t.count}</option>
                          <option value="time">{t.time}</option>
                          <option value="currency">{t.currency}</option>
                          <option value="percent">{t.percent}</option>
                          <option value="custom">{t.custom}</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                          {t.targetValueLabel}
                        </label>
                        <input
                          type="number"
                          step="any"
                          dir="ltr"
                          value={targetValue}
                          onChange={(e) => setTargetValue(e.target.value)}
                          className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                          {t.unitLabelInput}
                        </label>
                        <input
                          type="text"
                          maxLength={VALIDATION.maxUnitLabel}
                          value={unitLabel}
                          onChange={(e) => setUnitLabel(e.target.value)}
                          className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* KPI fields */}
                {mode.kind === 'kpi' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                          {t.unitTypeLabel}
                        </label>
                        <select
                          value={unitType}
                          onChange={(e) => setUnitType(e.target.value as UnitType)}
                          className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                        >
                          <option value="currency">{t.currency}</option>
                          <option value="number">{t.number}</option>
                          <option value="percent">{t.percent}</option>
                          <option value="time">{t.time}</option>
                          <option value="custom">{t.custom}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                          {t.unitLabelInput}
                        </label>
                        <input
                          type="text"
                          maxLength={VALIDATION.maxUnitLabel}
                          value={unitLabel}
                          onChange={(e) => setUnitLabel(e.target.value)}
                          className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                          {t.directionLabel}
                        </label>
                        <select
                          value={direction}
                          onChange={(e) => setDirection(e.target.value as KpiDirection)}
                          className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                        >
                          <option value="increase">{t.dirIncrease}</option>
                          <option value="decrease">{t.dirDecrease}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                          {t.cadenceLabel}
                        </label>
                        <select
                          value={cadence}
                          onChange={(e) => setCadence(e.target.value as KpiCadence)}
                          className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                        >
                          <option value="daily">{t.daily}</option>
                          <option value="weekly">{t.weekly}</option>
                          <option value="monthly">{t.monthly}</option>
                          <option value="quarterly">{t.quarterly}</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                          {t.startValueLabel}
                        </label>
                        <input
                          type="number"
                          step="any"
                          dir="ltr"
                          value={startValue}
                          onChange={(e) => setStartValue(e.target.value)}
                          className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                          {t.currentValueLabel}
                        </label>
                        <input
                          type="number"
                          step="any"
                          dir="ltr"
                          value={currentValue}
                          onChange={(e) => setCurrentValue(e.target.value)}
                          className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                          {t.targetValueLabel}
                        </label>
                        <input
                          type="number"
                          step="any"
                          dir="ltr"
                          value={targetValue}
                          onChange={(e) => setTargetValue(e.target.value)}
                          className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Link KPI/Target to Goals */}
                {(mode.kind === 'kpi' || mode.kind === 'target') && goals.length > 0 && (
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-2">
                      {t.linkedGoalsLabel}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {goals.map((g) => {
                        const active = linkedGoalIds.includes(g.id);
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => toggleGoalLink(g.id)}
                            className={`min-h-[36px] px-3 rounded-lg text-xs font-medium border transition-colors ${
                              active
                                ? 'bg-accent-soft border-accent text-accent'
                                : 'border-line bg-surface text-ink-secondary hover:bg-elevated'
                            }`}
                          >
                            {g.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Status when editing */}
                {isEditing && (
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                      {t.colStatus}
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as 'active' | 'completed' | 'archived')}
                      className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                    >
                      <option value="active">{t.filterActive}</option>
                      <option value="completed">{t.filterCompleted}</option>
                      <option value="archived">{t.filterArchived}</option>
                    </select>
                  </div>
                )}
              </>
            )}
          </form>
        )}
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
