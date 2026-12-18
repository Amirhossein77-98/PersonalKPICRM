import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { usePreferences } from '../../hooks/usePreferences';
import { useWorkspace } from '../../hooks/useWorkspace';
import { clampPct, formatUnitValue } from '../../lib/analytics';
import { formatNumberLocale, todayDateKey } from '../../lib/calendar';
import type { KPI, TargetItem } from '../../lib/types';
import { ProgressRing, SheetModal } from '../ui/Primitives';

interface QuickCheckInSheetProps {
  kpi?: KPI | null;
  target?: TargetItem | null;
  onClose: () => void;
}

export const QuickCheckInSheet: React.FC<QuickCheckInSheetProps> = ({ kpi, target, onClose }) => {
  const { t, lang, dir } = usePreferences();
  const { logKpiCheckIn, logTargetCheckIn } = useWorkspace();
  const open = Boolean(kpi || target);

  const [mode, setMode] = useState<'exact' | 'delta'>('delta');
  const [rawInput, setRawInput] = useState('');
  const [dateKey, setDateKey] = useState(todayDateKey());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (kpi) {
      setMode('exact');
      setRawInput(String(kpi.currentValue));
      setDateKey(todayDateKey());
      setNote('');
    } else if (target) {
      setMode('exact');
      setRawInput(String(target.currentValue));
      setDateKey(todayDateKey());
      setNote('');
    }
  }, [kpi, target]);

  const item = kpi || target;

  const computedNewValue = useMemo(() => {
    if (!item) return 0;
    const parsed = Number(rawInput);
    if (!Number.isFinite(parsed)) return item.currentValue;
    return mode === 'delta' ? Math.round((item.currentValue + parsed) * 100) / 100 : parsed;
  }, [item, rawInput, mode]);

  const previewPct = useMemo(() => {
    if (kpi) {
      const span = kpi.targetValue - kpi.startValue;
      if (Math.abs(span) < 1e-9) return 0;
      return clampPct(((computedNewValue - kpi.startValue) / span) * 100);
    }
    if (target) {
      return target.targetValue > 0 ? clampPct((computedNewValue / target.targetValue) * 100) : 0;
    }
    return 0;
  }, [kpi, target, computedNewValue]);

  const stepAmount = useMemo(() => {
    if (!item) return 1;
    const span = kpi ? Math.abs(kpi.targetValue - kpi.startValue) : target?.targetValue || 1;
    if (span >= 1000) return Math.round(span / 20);
    if (span >= 100) return 5;
    if (span >= 20) return 1;
    return 0.5;
  }, [item, kpi, target]);

  const handleStep = (dirSign: number) => {
    const base = Number(rawInput) || 0;
    const next = Math.round((base + dirSign * stepAmount) * 100) / 100;
    setRawInput(String(next));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    setSaving(true);
    try {
      if (kpi) {
        await logKpiCheckIn(kpi.id, computedNewValue, dateKey, note);
      } else if (target) {
        await logTargetCheckIn(target.id, computedNewValue, dateKey, note);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title={item ? `${t.checkIn} · ${item.title}` : t.checkIn}
      dir={dir}
      footer={
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border border-line text-sm font-medium text-ink-secondary hover:bg-elevated transition-colors"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            form="quick-checkin-form"
            disabled={saving}
            className="flex-1 min-h-[44px] rounded-xl bg-accent text-on-accent text-sm font-semibold hover:bg-accent-hover disabled:opacity-60 transition-colors"
          >
            {saving ? '...' : t.save}
          </button>
        </div>
      }
    >
      {item && (
        <form id="quick-checkin-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          {/* Live Preview Header */}
          <div className="flex items-center gap-4 rounded-2xl bg-elevated/60 p-4">
            <ProgressRing value={previewPct} size={70} strokeWidth={6}>
              <span className="text-sm font-bold tabular-nums text-ink">
                {formatNumberLocale(previewPct, lang, 0)}%
              </span>
            </ProgressRing>
            <div className="min-w-0">
              <div className="text-xs text-ink-muted">
                {formatUnitValue(item.currentValue, item.unitType, item.unitLabel, lang)} →{' '}
                <span className="font-semibold text-accent tabular-nums">
                  {formatUnitValue(computedNewValue, item.unitType, item.unitLabel, lang)}
                </span>
              </div>
              <div className="mt-1 text-xs text-ink-secondary tabular-nums">
                {t.targetValueLabel}:{' '}
                {formatUnitValue(item.targetValue, item.unitType, item.unitLabel, lang)}
              </div>
            </div>
          </div>

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-elevated">
            <button
              type="button"
              onClick={() => {
                setMode('exact');
                setRawInput(String(item.currentValue));
              }}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                mode === 'exact' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary'
              }`}
            >
              {t.setExact}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('delta');
                setRawInput(String(stepAmount));
              }}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                mode === 'delta' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary'
              }`}
            >
              {t.addDelta}
            </button>
          </div>

          {/* Numeric Stepper Input */}
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-2">
              {mode === 'delta' ? t.addDelta : t.newValueLabel}
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                className="min-h-[48px] min-w-[48px] rounded-xl border border-line bg-surface inline-flex items-center justify-center text-ink hover:bg-elevated active:scale-95 transition-transform"
                aria-label="Decrease"
              >
                <Minus className="h-5 w-5" />
              </button>
              <input
                type="number"
                step="any"
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                dir="ltr"
                className="flex-1 min-h-[48px] rounded-xl border border-line bg-surface px-4 text-center text-lg font-semibold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                required
              />
              <button
                type="button"
                onClick={() => handleStep(1)}
                className="min-h-[48px] min-w-[48px] rounded-xl border border-line bg-surface inline-flex items-center justify-center text-ink hover:bg-elevated active:scale-95 transition-transform"
                aria-label="Increase"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Slider for Percentage KPIs */}
          {kpi && kpi.unitType === 'percent' && mode === 'exact' && (
            <input
              type="range"
              min={Math.min(kpi.startValue, kpi.targetValue)}
              max={Math.max(kpi.startValue, kpi.targetValue)}
              step={1}
              value={Number(rawInput) || 0}
              onChange={(e) => setRawInput(e.target.value)}
              className="w-full accent-[var(--accent-main)]"
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                {t.dateLabel}
              </label>
              <input
                type="date"
                value={dateKey}
                onChange={(e) => setDateKey(e.target.value)}
                dir="ltr"
                className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1.5">
              {t.noteLabel}
            </label>
            <textarea
              rows={2}
              maxLength={240}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-xl border border-line bg-surface p-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent resize-none"
            />
          </div>
        </form>
      )}
    </SheetModal>
  );
};
