import React from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, Minus, Pencil, Plus, Sparkles } from 'lucide-react';
import { useGoalTree } from '../../hooks/useGoalTree';
import { usePreferences } from '../../hooks/usePreferences';
import { formatDateDisplay, formatNumberLocale } from '../../lib/calendar';
import { getTaskProgressPct } from '../../lib/gamification';
import type { TaskItem } from '../../lib/types';

interface TaskRowProps {
  task: TaskItem;
  subtitle?: string;
  accentColor?: string;
  onEdit?: (task: TaskItem) => void;
  showDueDate?: boolean;
}

export const TaskRow: React.FC<TaskRowProps> = ({
  task,
  subtitle,
  accentColor = 'var(--accent-main)',
  onEdit,
  showDueDate = false,
}) => {
  const { lang, t } = usePreferences();
  const { toggleTask, bumpTask, duplicateTask } = useGoalTree();

  const pct = getTaskProgressPct(task);
  const done = task.completed;
  const isProgress = task.kind === 'progress';

  const bigStep = task.targetValue >= 20 ? 5 : 0;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className={`rounded-2xl glass-card p-3.5 transition-all ${
        done ? 'opacity-70' : 'hover:border-accent/35'
      }`}
    >
      <div className="flex items-start gap-3">
        {/* Big One-Tap Check Circle */}
        <button
          type="button"
          onClick={() => void toggleTask(task)}
          aria-label={task.title}
          className={`mt-0.5 h-10 w-10 rounded-full flex items-center justify-center shrink-0 transition-all active:scale-90 ${
            done
              ? 'bg-emerald-500 text-white shadow-sm'
              : 'border-2 border-line bg-elevated/60 text-transparent hover:border-accent hover:text-accent/40'
          }`}
        >
          <Check className="h-5 w-5" strokeWidth={2.8} />
        </button>

        {/* Body */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div
                className={`text-sm font-semibold leading-snug ${
                  done ? 'line-through text-ink-muted' : 'text-ink'
                }`}
              >
                {task.title}
              </div>
              {(subtitle || showDueDate) && (
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted">
                  {subtitle && <span className="truncate">{subtitle}</span>}
                  {subtitle && showDueDate && <span aria-hidden="true">·</span>}
                  {showDueDate && (
                    <span className="tabular-nums">
                      {formatDateDisplay(task.dueDate, lang, 'short')}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <span
                className={`inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums whitespace-nowrap ${
                  done
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-accent-soft text-accent'
                }`}
              >
                <Sparkles className="h-2.5 w-2.5" />
                +{formatNumberLocale(task.xp, lang, 0)} XP
              </span>
              <button
                type="button"
                onClick={() => void duplicateTask(task)}
                aria-label={t.duplicate}
                title={t.duplicate}
                className="h-7 w-7 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-accent hover:bg-accent-soft transition-colors"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(task)}
                  aria-label={t.edit}
                  title={t.edit}
                  className="h-7 w-7 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-elevated transition-colors"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Inline One-Tap Numeric Progress Bar & Controls */}
          {isProgress && (
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-ink tabular-nums">
                  {formatNumberLocale(task.currentValue, lang, 0)} /{' '}
                  {formatNumberLocale(task.targetValue, lang, 0)}
                  {task.unitLabel ? ` ${task.unitLabel}` : ''}
                </span>
                <span className="text-[11px] font-semibold text-ink-muted tabular-nums">
                  {formatNumberLocale(pct, lang, 0)}%
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-elevated overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{ backgroundColor: done ? '#10B981' : accentColor }}
                  initial={false}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>

              <div className="flex items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  disabled={task.currentValue <= 0}
                  onClick={() => void bumpTask(task, -1)}
                  className="min-h-[32px] min-w-[36px] px-2.5 rounded-full border border-line bg-surface/75 text-xs font-semibold text-ink-secondary hover:bg-elevated disabled:opacity-40 inline-flex items-center justify-center transition-colors active:scale-95"
                  aria-label="-1"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={done}
                  onClick={() => void bumpTask(task, 1)}
                  className="min-h-[32px] px-3.5 rounded-full bg-accent-soft text-accent text-xs font-bold hover:opacity-90 disabled:opacity-40 inline-flex items-center gap-1 transition-all active:scale-95 tabular-nums"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{formatNumberLocale(1, lang, 0)}</span>
                </button>
                {bigStep > 0 && (
                  <button
                    type="button"
                    disabled={done}
                    onClick={() => void bumpTask(task, bigStep)}
                    className="min-h-[32px] px-3.5 rounded-full bg-accent text-on-accent text-xs font-bold hover:bg-accent-hover disabled:opacity-40 inline-flex items-center gap-1 transition-all active:scale-95 tabular-nums"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{formatNumberLocale(bigStep, lang, 0)}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};
