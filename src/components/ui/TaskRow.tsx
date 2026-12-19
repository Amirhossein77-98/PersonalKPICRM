import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
import { hapticTick, SPRING_BOUNCE, SPRING_SNAPPY } from '../../lib/amMotion';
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

const MINI_SPARKS = [
  { x: -18, y: -18, color: '#60a5fa' },
  { x: 18, y: -20, color: '#fd9966' },
  { x: -24, y: 2, color: '#7cc4ff' },
  { x: 24, y: -2, color: '#818cf8' },
  { x: -12, y: 18, color: '#38bdf8' },
  { x: 14, y: 16, color: '#fd9966' },
];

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
  const [burstId, setBurstId] = useState(0);
  const [bumpPulse, setBumpPulse] = useState(0);

  const pct = getTaskProgressPct(task);
  const done = task.completed;
  const isProgress = task.kind === 'progress';
  const compact = density === 'compact';
  const today = todayDateKey();
  const isOverdue = !done && Boolean(task.dueDate) && task.dueDate < today;
  const hasNote = Boolean(task.note && task.note.trim().length > 0);
  const bigStep = task.targetValue >= 20 ? 5 : 0;

  useEffect(() => {
    if (!burstId) return;
    const timer = window.setTimeout(() => setBurstId(0), 750);
    return () => window.clearTimeout(timer);
  }, [burstId]);

  const handleToggle = () => {
    if (!done) {
      setBurstId((prev) => prev + 1);
      hapticTick([14, 24, 18]);
    } else {
      hapticTick(8);
    }
    void toggleTask(task);
  };

  const handleBump = (delta: number) => {
    const willComplete = !done && task.currentValue + delta >= task.targetValue;
    if (willComplete) {
      setBurstId((prev) => prev + 1);
      hapticTick([16, 28, 22]);
    } else {
      hapticTick(8);
    }
    setBumpPulse((prev) => prev + 1);
    void bumpTask(task, delta);
  };

  const containerClass = flat
    ? `am-row-divider group relative transition-colors ${compact ? 'py-3 px-3 sm:px-4' : 'py-3.5 px-4 sm:px-5'} ${
        done ? 'opacity-72' : isOverdue ? 'bg-[var(--am-error)]/[0.03]' : 'hover:bg-elevated/55'
      }`
    : `group relative rounded-[22px] surface-card am-card-lift ${compact ? 'px-3.5 py-2.5' : 'p-4'} ${
        done
          ? 'opacity-74 bg-elevated/45'
          : isOverdue
            ? 'border-[var(--am-error)]/40'
            : ''
      }`;

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: done ? 0.76 : 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: -6 }}
      transition={SPRING_SNAPPY}
      className={containerClass}
    >
      <div className="flex items-start gap-3">
        {/* AMDesignPro Rounded-Square Check with Ripple + Sparks + Floating +XP */}
        <div className="relative shrink-0 mt-0.5">
          {burstId > 0 && (
            <>
              <span
                key={`rip-${burstId}`}
                aria-hidden="true"
                className="am-check-ripple pointer-events-none absolute inset-0 rounded-[13px] border-2 border-[var(--am-good)]"
              />
              {MINI_SPARKS.map((sp, i) => (
                <motion.span
                  key={`sp-${burstId}-${i}`}
                  aria-hidden="true"
                  initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                  animate={{ x: sp.x, y: sp.y, scale: 0, opacity: 0 }}
                  transition={{ duration: 0.52, ease: [0.16, 1, 0.3, 1] }}
                  className="pointer-events-none absolute start-1/2 top-1/2 -ms-1 -mt-1 h-2 w-2 rounded-full"
                  style={{ backgroundColor: sp.color }}
                />
              ))}
              {task.xp > 0 && (
                <motion.span
                  key={`xp-${burstId}`}
                  aria-hidden="true"
                  initial={{ opacity: 0, y: 2, scale: 0.65 }}
                  animate={{ opacity: [0, 1, 1, 0], y: [-6, -24, -36, -44], scale: [0.65, 1.12, 1, 0.9] }}
                  transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
                  className="pointer-events-none absolute -top-2 start-1/2 -translate-x-1/2 z-20 whitespace-nowrap rounded-full bg-accent px-2 py-0.5 text-[10px] font-extrabold text-on-accent shadow-md tabular-nums"
                >
                  +{formatNumberLocale(task.xp, lang, 0)} XP
                </motion.span>
              )}
            </>
          )}

          <motion.button
            type="button"
            onClick={handleToggle}
            whileHover={{ scale: 1.07 }}
            whileTap={{ scale: 0.86 }}
            animate={done ? { scale: [0.92, 1.14, 1] } : { scale: 1 }}
            transition={SPRING_BOUNCE}
            aria-label={task.title}
            aria-pressed={done}
            className={`relative z-10 rounded-[13px] flex items-center justify-center transition-colors ${
              compact ? 'h-9 w-9' : 'h-11 w-11'
            } ${
              done
                ? 'bg-[var(--am-good)] text-white dark:text-[#071a33] shadow-sm'
                : isOverdue
                  ? 'border-2 border-[var(--am-error)]/60 bg-[var(--am-error)]/8 text-transparent hover:border-[var(--am-error)]'
                  : 'border-2 border-line/70 bg-elevated/45 text-transparent hover:border-accent hover:bg-accent-soft/65'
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
          </motion.button>
        </div>

        {/* Main Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div
                className={`${compact ? 'text-[14px]' : 'text-[15px]'} font-bold leading-snug transition-colors duration-200 ${
                  done ? 'line-through text-ink-muted decoration-2' : 'text-ink group-hover:text-accent'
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
                        onClick={() => {
                          hapticTick(6);
                          setNoteOpen((p) => !p);
                        }}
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

            {/* Persistent Accessible Action Controls with snappy micro-springs */}
            <div className="flex items-center gap-1 shrink-0">
              {(showPostpone || isOverdue) && !done && (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => {
                    hapticTick(10);
                    void postponeTaskToTomorrow(task);
                  }}
                  aria-label={t.postponeTomorrow}
                  title={t.postponeTomorrow}
                  className="min-h-[34px] px-3 rounded-full bg-[var(--am-peach)] text-[#8c3d0d] dark:text-[#ffd8bf] text-[11px] font-bold inline-flex items-center gap-1 hover:opacity-90 whitespace-nowrap"
                >
                  <CalendarArrowUp className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t.postponeTomorrow}</span>
                </motion.button>
              )}
              <motion.button
                type="button"
                whileHover={{ scale: 1.12, rotate: -6 }}
                whileTap={{ scale: 0.86 }}
                onClick={() => {
                  hapticTick(8);
                  void duplicateTask(task);
                }}
                aria-label={t.duplicate}
                title={t.duplicate}
                className="h-8 w-8 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-accent hover:bg-accent-soft transition-colors"
              >
                <Copy className="h-3.5 w-3.5" />
              </motion.button>
              {onEdit && (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.12, rotate: 6 }}
                  whileTap={{ scale: 0.86 }}
                  onClick={() => {
                    hapticTick(6);
                    onEdit(task);
                  }}
                  aria-label={t.edit}
                  title={t.edit}
                  className="h-8 w-8 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-elevated transition-colors"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </motion.button>
              )}
            </div>
          </div>

          {/* Animated Expandable Short Note */}
          <AnimatePresence initial={false}>
            {hasNote && noteOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0, y: -4 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.2, 0.85, 0.22, 1] }}
                className="overflow-hidden"
              >
                <div className="mt-2.5 rounded-[16px] bg-elevated/80 px-3.5 py-2.5 text-xs text-ink-secondary leading-relaxed whitespace-pre-wrap break-words">
                  {task.note}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Inline Numeric Progress Bar & Tactile Pill Controls */}
          {isProgress && (
            <div className={`${compact ? 'mt-2.5 space-y-1.5' : 'mt-3.5 space-y-2.5'}`}>
              <div className="flex items-center justify-between gap-2 text-xs">
                <motion.span
                  key={`val-${task.currentValue}-${bumpPulse}`}
                  initial={bumpPulse > 0 ? { scale: 1.18, color: 'var(--am-action)' } : false}
                  animate={{ scale: 1, color: 'var(--am-ink)' }}
                  transition={SPRING_BOUNCE}
                  className="inline-block font-bold tabular-nums origin-start"
                >
                  {formatNumberLocale(task.currentValue, lang, 0)} /{' '}
                  {formatNumberLocale(task.targetValue, lang, 0)}
                  {task.unitLabel ? ` ${task.unitLabel}` : ''}
                </motion.span>
                <motion.span
                  key={`pct-${pct}`}
                  initial={bumpPulse > 0 ? { scale: 1.16 } : false}
                  animate={{ scale: 1 }}
                  transition={SPRING_BOUNCE}
                  className="text-[12px] font-bold text-ink-muted tabular-nums"
                >
                  {formatNumberLocale(pct, lang, 0)}%
                </motion.span>
              </div>

              <div className="h-2.5 w-full am-meter-track">
                <motion.div
                  className="h-full rounded-full am-meter-fill"
                  initial={false}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.42, ease: [0.2, 0.85, 0.22, 1] }}
                  style={{
                    backgroundColor: done ? 'var(--am-good)' : accentColor,
                  }}
                />
              </div>

              <div className="flex items-center gap-2 pt-0.5">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.07 }}
                  whileTap={{ scale: 0.88 }}
                  disabled={task.currentValue <= 0}
                  onClick={() => handleBump(-1)}
                  className="min-h-[36px] min-w-[40px] px-2.5 rounded-full border border-line bg-surface text-xs font-bold text-ink-secondary hover:bg-elevated disabled:opacity-40 inline-flex items-center justify-center transition-colors"
                  aria-label="-1"
                >
                  <Minus className="h-3.5 w-3.5" />
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.06, y: -1 }}
                  whileTap={{ scale: 0.88 }}
                  disabled={done}
                  onClick={() => handleBump(1)}
                  className="min-h-[36px] px-4 rounded-full bg-accent-soft text-accent text-xs font-bold hover:opacity-95 disabled:opacity-40 inline-flex items-center gap-1 tabular-nums transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{formatNumberLocale(1, lang, 0)}</span>
                </motion.button>
                {bigStep > 0 && (
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.06, y: -1 }}
                    whileTap={{ scale: 0.88 }}
                    disabled={done}
                    onClick={() => handleBump(bigStep)}
                    className="am-cta-gleam min-h-[36px] px-4 rounded-full bg-accent text-on-accent text-xs font-bold hover:bg-accent-hover disabled:opacity-40 inline-flex items-center gap-1 tabular-nums shadow-xs transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{formatNumberLocale(bigStep, lang, 0)}</span>
                  </motion.button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};
