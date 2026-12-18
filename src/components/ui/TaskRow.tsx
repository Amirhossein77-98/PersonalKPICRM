import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  CalendarArrowUp,
  Check,
  Copy,
  Minus,
  Pencil,
  Plus,
  Repeat,
  StickyNote,
} from 'lucide-react';
import { useGoalTree } from '../../hooks/useGoalTree';
import { usePreferences } from '../../hooks/usePreferences';
import { formatDateDisplay, formatNumberLocale, todayDateKey } from '../../lib/calendar';
import { getTaskProgressPct } from '../../lib/gamification';
import type { TaskItem } from '../../lib/types';

interface TaskRowProps {
  task: TaskItem;
  subtitle?: string;
  accentColor?: string;
  onEdit?: (task: TaskItem) => void;
  showDueDate?: boolean;
  showPostpone?: boolean;
}

export const TaskRow: React.FC<TaskRowProps> = ({
  task,
  subtitle,
  accentColor = 'var(--accent-main)',
  onEdit,
  showDueDate = false,
  showPostpone = false,
}) => {
  const { lang, t, density } = usePreferences();
  const { toggleTask, bumpTask, duplicateTask, postponeTaskToTomorrow } = useGoalTree();
  const [noteOpen, setNoteOpen] = useState(false);

  const pct = getTaskProgressPct(task);
  const done = task.completed;
  const isProgress = task.kind === 'progress';
  const compact = density === 'compact';
  const today = todayDateKey();
  const isOverdue = !done && Boolean(task.dueDate) && task.dueDate < today;
  const hasNote = Boolean(task.note && task.note.trim().length > 0);
  const bigStep = task.targetValue >= 20 ? 5 : 0;

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      className={`rounded-2xl glass-card transition-colors ${
        compact ? 'px-3 py-2.5' : 'p-3.5'
      } ${
        done
          ? 'opacity-70'
          : isOverdue
            ? 'border-rose-500/35 hover:border-rose-500/55'
            : 'hover:border-accent/45'
      }`}
    >
      <div className="flex items-start gap-3">
        {/* One-Tap Check Circle */}
        <button
          type="button"
          onClick={() => void toggleTask(task)}
          aria-label={task.title}
          className={`mt-0.5 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-90 ${
            compact ? 'h-8 w-8' : 'h-10 w-10'
          } ${
            done
              ? 'bg-emerald-500 text-white shadow-sm'
              : isOverdue
                ? 'border-2 border-rose-500/55 bg-rose-500/10 text-transparent hover:border-rose-500 hover:text-rose-500/50'
                : 'border-2 border-line bg-elevated/70 text-transparent hover:border-accent hover:text-accent/50'
          }`}
        >
          <Check className={compact ? 'h-4 w-4' : 'h-5 w-5'} strokeWidth={2.8} />
        </button>

        {/* Main Body */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div
                className={`${compact ? 'text-[13px]' : 'text-sm'} font-semibold leading-snug ${
                  done ? 'line-through text-ink-muted' : 'text-ink'
                }`}
              >
                {task.title}
              </div>

              {/* Quiet unboxed metadata line */}
              {(subtitle || showDueDate || task.seriesId || hasNote || isOverdue) && (
                <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-ink-muted">
                  {isOverdue && (
                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                      {t.overdueTitle}
                    </span>
                  )}
                  {isOverdue && (subtitle || showDueDate) && <span aria-hidden="true">·</span>}
                  {subtitle && <span className="truncate max-w-[200px]">{subtitle}</span>}
                  {subtitle && showDueDate && <span aria-hidden="true">·</span>}
                  {showDueDate && task.dueDate && (
                    <span className={`tabular-nums ${isOverdue ? 'text-rose-600 dark:text-rose-400 font-medium' : ''}`}>
                      {formatDateDisplay(task.dueDate, lang, 'short')}
                    </span>
                  )}
                  {task.seriesId && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-0.5 text-accent font-medium">
                        <Repeat className="h-2.5 w-2.5" />
                        {t.seriesBadge}
                      </span>
                    </>
                  )}
                  {hasNote && (
                    <>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => setNoteOpen((p) => !p)}
                        className="inline-flex items-center gap-0.5 text-ink-secondary hover:text-accent transition-colors"
                      >
                        <StickyNote className="h-2.5 w-2.5" />
                        <span>{noteOpen ? t.close : t.noteLabel.split(' ')[0]}</span>
                      </button>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      done ? 'text-emerald-600 dark:text-emerald-400' : 'text-accent'
                    }`}
                  >
                    +{formatNumberLocale(task.xp, lang, 0)} XP
                  </span>
                </div>
              )}
            </div>

            {/* Functional Action Icons */}
            <div className="flex items-center gap-0.5 shrink-0">
              {(showPostpone || isOverdue) && !done && (
                <button
                  type="button"
                  onClick={() => void postponeTaskToTomorrow(task)}
                  aria-label={t.postponeTomorrow}
                  title={t.postponeTomorrow}
                  className="min-h-[30px] px-2.5 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300 text-[10px] font-semibold inline-flex items-center gap-1 hover:bg-amber-500/20 transition-colors whitespace-nowrap"
                >
                  <CalendarArrowUp className="h-3 w-3" />
                  <span className="hidden sm:inline">{t.postponeTomorrow}</span>
                </button>
              )}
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

          {/* Expandable Short Note */}
          {hasNote && noteOpen && (
            <div className="mt-2 rounded-xl bg-elevated/65 px-3 py-2 text-xs text-ink-secondary leading-relaxed whitespace-pre-wrap break-words">
              {task.note}
            </div>
          )}

          {/* Inline Numeric Progress Bar & Controls */}
          {isProgress && (
            <div className={`${compact ? 'mt-2 space-y-1.5' : 'mt-3 space-y-2'}`}>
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
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{ width: `${pct}%`, backgroundColor: done ? '#10B981' : accentColor }}
                />
              </div>

              <div className="flex items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  disabled={task.currentValue <= 0}
                  onClick={() => void bumpTask(task, -1)}
                  className="min-h-[32px] min-w-[36px] px-2.5 rounded-full border border-line bg-surface/80 text-xs font-semibold text-ink-secondary hover:bg-elevated disabled:opacity-40 inline-flex items-center justify-center transition-colors active:scale-95"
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
