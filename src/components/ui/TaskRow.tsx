import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  CalendarArrowUp,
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
  /** When inside a single-plane AMDesignPro group panel, render flat with hairline divider. */
  flat?: boolean;
}

export const TaskRow: React.FC<TaskRowProps> = ({
  task,
  subtitle,
  accentColor = 'var(--am-action)',
  onEdit,
  showDueDate = false,
  showPostpone = false,
  flat = false,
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

  const containerClass = flat
    ? `am-row-divider transition-colors ${compact ? 'py-3 px-3 sm:px-4' : 'py-3.5 px-4 sm:px-5'} ${
        done ? 'opacity-68' : isOverdue ? 'bg-[var(--am-error)]/[0.03]' : 'hover:bg-elevated/45'
      }`
    : `rounded-[22px] surface-card transition-colors ${compact ? 'px-3.5 py-2.5' : 'p-4'} ${
        done
          ? 'opacity-72 bg-elevated/45'
          : isOverdue
            ? 'border-[var(--am-error)]/40'
            : 'hover:border-accent/45'
      }`;

  return (
    <motion.div
      layout="position"
      initial={false}
      animate={{ opacity: done ? 0.72 : 1 }}
      transition={{ duration: 0.18, ease: [0.2, 0.85, 0.22, 1] }}
      className={containerClass}
    >
      <div className="flex items-start gap-3">
        {/* AMDesignPro Rounded-Square Check with SVG Stroke Draw */}
        <button
          type="button"
          onClick={() => void toggleTask(task)}
          aria-label={task.title}
          aria-pressed={done}
          className={`am-press mt-0.5 rounded-[13px] flex items-center justify-center shrink-0 ${
            compact ? 'h-9 w-9' : 'h-11 w-11'
          } ${
            done
              ? 'bg-[var(--am-good)] text-white dark:text-[#071a33]'
              : isOverdue
                ? 'border-2 border-[var(--am-error)]/60 bg-[var(--am-error)]/8 text-transparent hover:border-[var(--am-error)]'
                : 'border-2 border-line/70 bg-elevated/45 text-transparent hover:border-accent hover:bg-accent-soft/55'
          }`}
        >
          {done && (
            <svg
              width={compact ? 16 : 20}
              height={compact ? 16 : 20}
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M5 12.5L10 17.5L19 7.5"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="am-check-path"
              />
            </svg>
          )}
        </button>

        {/* Main Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div
                className={`${compact ? 'text-[14px]' : 'text-[15px]'} font-bold leading-snug ${
                  done ? 'line-through text-ink-muted' : 'text-ink'
                }`}
              >
                {task.title}
              </div>

              {/* Clean unboxed AMDesignPro metadata line */}
              {(subtitle || showDueDate || task.seriesId || hasNote || isOverdue || task.xp > 0) && (
                <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] text-ink-muted">
                  {isOverdue && (
                    <span className="font-bold text-[var(--am-error)]">{t.overdueTitle}</span>
                  )}
                  {isOverdue && (subtitle || showDueDate) && <span aria-hidden="true">·</span>}
                  {subtitle && <span className="truncate max-w-[220px]">{subtitle}</span>}
                  {subtitle && showDueDate && <span aria-hidden="true">·</span>}
                  {showDueDate && task.dueDate && (
                    <span
                      className={`tabular-nums ${
                        isOverdue ? 'text-[var(--am-error)] font-semibold' : ''
                      }`}
                    >
                      {formatDateDisplay(task.dueDate, lang, 'short')}
                    </span>
                  )}
                  {task.seriesId && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-0.5 text-accent font-semibold">
                        <Repeat className="h-3 w-3" />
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
                        className="inline-flex items-center gap-0.5 text-ink-secondary hover:text-accent font-medium transition-colors"
                      >
                        <StickyNote className="h-3 w-3" />
                        <span>{noteOpen ? t.close : t.noteLabel.split(' ')[0]}</span>
                      </button>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-bold tabular-nums ${
                      done ? 'text-[var(--am-good)]' : 'text-[var(--am-terracotta)]'
                    }`}
                  >
                    +{formatNumberLocale(task.xp, lang, 0)} XP
                  </span>
                </div>
              )}
            </div>

            {/* Persistent Accessible Action Controls (never hover-only) */}
            <div className="flex items-center gap-1 shrink-0">
              {(showPostpone || isOverdue) && !done && (
                <button
                  type="button"
                  onClick={() => void postponeTaskToTomorrow(task)}
                  aria-label={t.postponeTomorrow}
                  title={t.postponeTomorrow}
                  className="am-press min-h-[34px] px-3 rounded-full bg-[var(--am-peach)] text-[#8c3d0d] dark:text-[#ffd8bf] text-[11px] font-bold inline-flex items-center gap-1 hover:opacity-90 whitespace-nowrap"
                >
                  <CalendarArrowUp className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t.postponeTomorrow}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void duplicateTask(task)}
                aria-label={t.duplicate}
                title={t.duplicate}
                className="am-press h-8 w-8 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-accent hover:bg-accent-soft"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(task)}
                  aria-label={t.edit}
                  title={t.edit}
                  className="am-press h-8 w-8 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-elevated"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Expandable Short Note */}
          {hasNote && noteOpen && (
            <div className="mt-2.5 rounded-[16px] bg-elevated/75 px-3.5 py-2.5 text-xs text-ink-secondary leading-relaxed whitespace-pre-wrap break-words">
              {task.note}
            </div>
          )}

          {/* Inline Numeric Progress Bar & Tactile Pill Controls */}
          {isProgress && (
            <div className={`${compact ? 'mt-2.5 space-y-1.5' : 'mt-3.5 space-y-2.5'}`}>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-ink tabular-nums">
                  {formatNumberLocale(task.currentValue, lang, 0)} /{' '}
                  {formatNumberLocale(task.targetValue, lang, 0)}
                  {task.unitLabel ? ` ${task.unitLabel}` : ''}
                </span>
                <span className="text-[12px] font-bold text-ink-muted tabular-nums">
                  {formatNumberLocale(pct, lang, 0)}%
                </span>
              </div>

              <div className="h-2.5 w-full am-meter-track">
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: done ? 'var(--am-good)' : accentColor,
                  }}
                />
              </div>

              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={task.currentValue <= 0}
                  onClick={() => void bumpTask(task, -1)}
                  className="am-press min-h-[36px] min-w-[40px] px-2.5 rounded-full border border-line bg-surface text-xs font-bold text-ink-secondary hover:bg-elevated disabled:opacity-40 inline-flex items-center justify-center"
                  aria-label="-1"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={done}
                  onClick={() => void bumpTask(task, 1)}
                  className="am-press min-h-[36px] px-4 rounded-full bg-accent-soft text-accent text-xs font-bold hover:opacity-90 disabled:opacity-40 inline-flex items-center gap-1 tabular-nums"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{formatNumberLocale(1, lang, 0)}</span>
                </button>
                {bigStep > 0 && (
                  <button
                    type="button"
                    disabled={done}
                    onClick={() => void bumpTask(task, bigStep)}
                    className="am-press min-h-[36px] px-4 rounded-full bg-accent text-on-accent text-xs font-bold hover:bg-accent-hover disabled:opacity-40 inline-flex items-center gap-1 tabular-nums"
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
