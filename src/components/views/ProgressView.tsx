import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  CheckCheck,
  CheckCircle2,
  Compass,
  Flame,
  Footprints,
  Lock,
  Star,
  TrendingDown,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useGoalTree } from '../../hooks/useGoalTree';
import { usePreferences } from '../../hooks/usePreferences';
import { useWorkspace } from '../../hooks/useWorkspace';
import { hapticTick, SPRING_BOUNCE } from '../../lib/amMotion';
import { formatDateDisplay, formatNumberLocale } from '../../lib/calendar';
import { type ActivityDay, type BadgeStatus, getGoalTreeProgress } from '../../lib/gamification';
import { getCategoryLabel } from '../../lib/i18n';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { InteractiveOrbitCard } from '../ui/InteractiveOrbitCard';
import { CategoryIcon } from '../ui/Primitives';

const BadgeIcon: React.FC<{ icon: BadgeStatus['icon']; className?: string }> = ({ icon, className }) => {
  switch (icon) {
    case 'Footprints': return <Footprints className={className} />;
    case 'Compass': return <Compass className={className} />;
    case 'Zap': return <Zap className={className} />;
    case 'Trophy': return <Trophy className={className} />;
    case 'Flame': return <Flame className={className} />;
    case 'Award': return <Award className={className} />;
    case 'CheckCheck': return <CheckCheck className={className} />;
    default: return <Star className={className} />;
  }
};

function heatLevelClass(xp: number): string {
  if (xp <= 0) return 'bg-elevated border-line/70';
  if (xp < 30) return 'bg-[#1d4ed8]/20 dark:bg-[#7cc4ff]/20 border-[#1d4ed8]/28 dark:border-[#7cc4ff]/30';
  if (xp < 60) return 'bg-[#1d4ed8]/46 dark:bg-[#7cc4ff]/44 border-[#1d4ed8]/52 dark:border-[#7cc4ff]/50';
  if (xp < 100) return 'bg-[#1d4ed8]/74 dark:bg-[#7cc4ff]/72 border-[#1d4ed8]/80 dark:border-[#7cc4ff]/78';
  return 'bg-[#1d4ed8] dark:bg-[#7cc4ff] border-[#1e40af] dark:border-[#a3d6ff]';
}

export const ProgressView: React.FC = () => {
  const { t, lang } = usePreferences();
  const { categories, goals } = useWorkspace();
  const { sprints, tasks, stats } = useGoalTree();

  const [range, setRange] = useState<'7d' | '30d'>('7d');
  const [selectedDay, setSelectedDay] = useState<ActivityDay | null>(null);

  const chartData = useMemo(() => {
    const src = range === '7d' ? stats.dailyActivity : stats.activity30d;
    return src.map((d) => ({
      name: formatDateDisplay(d.dateKey, lang, 'short'),
      xp: d.xp,
      count: d.count,
    }));
  }, [range, stats.dailyActivity, stats.activity30d, lang]);

  // Organize 84 days into 12 columns of 7 days (LTR time progression)
  const heatmapWeeks = useMemo(() => {
    const cols: ActivityDay[][] = [];
    for (let i = 0; i < stats.heatmapDays.length; i += 7) {
      cols.push(stats.heatmapDays.slice(i, i + 7));
    }
    return cols;
  }, [stats.heatmapDays]);

  const weekDelta = stats.thisWeekXp - stats.lastWeekXp;
  const weekDeltaPct =
    stats.lastWeekXp > 0
      ? Math.round((weekDelta / stats.lastWeekXp) * 100)
      : stats.thisWeekXp > 0
        ? 100
        : 0;

  const realCatBreakdown = useMemo(() => {
    return categories
      .map((cat) => {
        const catGoals = goals.filter((g) => g.status !== 'archived' && g.categoryIds.includes(cat.id));
        if (catGoals.length === 0) return null;
        const avg = Math.round(
          catGoals.reduce((acc, g) => acc + getGoalTreeProgress(g, sprints, tasks).pct, 0) / catGoals.length
        );
        return { cat, avg, count: catGoals.length };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [categories, goals, sprints, tasks]);

  const unlockedCount = stats.badges.filter((b) => b.unlocked).length;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">{t.navProgress}</h1>

      {/* Interactive Liquid Orbit Level Hero */}
      <InteractiveOrbitCard className="rounded-[32px] p-6 sm:p-7 space-y-5">
        <div className="flex items-center gap-4 sm:gap-5">
          <motion.div
            whileHover={{ scale: 1.07, rotate: 4 }}
            transition={SPRING_BOUNCE}
            className="h-[72px] w-[72px] rounded-full am-orbit-glass flex flex-col items-center justify-center shrink-0 cursor-default"
          >
            <span className="text-[10px] font-semibold text-white/75">{t.levelLabel}</span>
            <span className="text-3xl font-extrabold text-white leading-none">
              <AnimatedNumber value={stats.level.level} lang={lang} />
            </span>
          </motion.div>
          <div className="flex-1 min-w-0">
            <div className="text-xl sm:text-2xl font-extrabold text-white">
              <AnimatedNumber value={stats.totalXp} lang={lang} /> {t.xpLabel}
            </div>
            <div className="mt-2.5 h-3 w-full rounded-full bg-white/16 overflow-hidden">
              <motion.div
                className="h-full rounded-full am-meter-fill"
                style={{ background: 'linear-gradient(90deg, #fd9966, #7cc4ff)' }}
                initial={{ width: 0 }}
                animate={{ width: `${stats.level.progressPct}%` }}
                transition={{ duration: 0.65, ease: [0.2, 0.85, 0.22, 1] }}
              />
            </div>
            <div className="mt-1.5 text-xs text-white/75 tabular-nums">
              <AnimatedNumber value={stats.level.currentLevelXp} lang={lang} /> /{' '}
              <AnimatedNumber value={stats.level.nextLevelXp} lang={lang} /> XP
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-4 border-t border-white/15">
          {[
            { label: t.statsTasksDone, val: stats.completedTasks, cls: 'text-white', suffix: '' },
            { label: t.statsSprintsDone, val: stats.completedSprints, cls: 'text-[#7cc4ff]', suffix: '' },
            { label: t.statsGoalsDone, val: stats.completedGoals, cls: 'text-[#ffd2a8]', suffix: '' },
            { label: t.statsStreak, val: stats.streak, cls: 'text-[#ffb98a]', suffix: ` ${t.days}` },
            { label: t.onTimeRateLabel, val: stats.onTimeRate, cls: 'text-white', suffix: '%' },
          ].map((tile) => (
            <motion.div
              key={tile.label}
              whileHover={{ y: -2, scale: 1.03 }}
              transition={SPRING_BOUNCE}
              className="rounded-[20px] am-orbit-glass p-3.5 cursor-default"
            >
              <div className="text-[11px] text-white/75">{tile.label}</div>
              <div className={`mt-1 text-xl font-extrabold ${tile.cls}`}>
                <AnimatedNumber value={tile.val} lang={lang} />
                {tile.suffix}
              </div>
            </motion.div>
          ))}
          <motion.div
            whileHover={{ y: -2, scale: 1.03 }}
            transition={SPRING_BOUNCE}
            className="rounded-[20px] am-orbit-glass p-3.5 cursor-default"
          >
            <div className="text-[11px] text-white/75">{t.vsLastWeekLabel}</div>
            <div
              className={`mt-1 text-xl font-extrabold tabular-nums inline-flex items-center gap-1 ${
                weekDelta >= 0 ? 'text-[#7cc4ff]' : 'text-[#ffada8]'
              }`}
            >
              {weekDelta >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
              <span>
                {weekDelta >= 0 ? '+' : ''}
                <AnimatedNumber value={weekDeltaPct} lang={lang} />%
              </span>
            </div>
          </motion.div>
        </div>
      </InteractiveOrbitCard>

      {/* 12-Week Activity Heatmap */}
      <section className="rounded-[28px] surface-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-[17px] font-extrabold text-ink">{t.heatmapTitle}</h2>
          <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
            <span>{t.heatmapLess}</span>
            <span className="h-3 w-3 rounded-[4px] border bg-elevated border-line/70" />
            <span className="h-3 w-3 rounded-[4px] border bg-[#1d4ed8]/20 dark:bg-[#7cc4ff]/20 border-[#1d4ed8]/28 dark:border-[#7cc4ff]/30" />
            <span className="h-3 w-3 rounded-[4px] border bg-[#1d4ed8]/46 dark:bg-[#7cc4ff]/44 border-[#1d4ed8]/52 dark:border-[#7cc4ff]/50" />
            <span className="h-3 w-3 rounded-[4px] border bg-[#1d4ed8]/74 dark:bg-[#7cc4ff]/72 border-[#1d4ed8]/80 dark:border-[#7cc4ff]/78" />
            <span className="h-3 w-3 rounded-[4px] border bg-[#1d4ed8] dark:bg-[#7cc4ff] border-[#1e40af] dark:border-[#a3d6ff]" />
            <span>{t.heatmapMore}</span>
          </div>
        </div>

        <div className="overflow-x-auto no-scrollbar pb-1" dir="ltr">
          <div className="inline-grid grid-flow-col gap-1.5 min-w-max">
            {heatmapWeeks.map((week, wIdx) => (
              <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                {week.map((day) => {
                  const active = selectedDay?.dateKey === day.dateKey;
                  return (
                    <motion.button
                      key={day.dateKey}
                      type="button"
                      whileHover={{ scale: 1.24, zIndex: 5 }}
                      whileTap={{ scale: 0.9 }}
                      transition={SPRING_BOUNCE}
                      onMouseEnter={() => setSelectedDay(day)}
                      onClick={() => {
                        hapticTick(6);
                        setSelectedDay(day);
                      }}
                      title={`${formatDateDisplay(day.dateKey, lang, 'short')}: ${day.count} / ${day.xp} XP`}
                      className={`h-4 w-4 sm:h-[18px] sm:w-[18px] rounded-[5px] border ${heatLevelClass(day.xp)} ${
                        active ? 'ring-2 ring-ink ring-offset-1 ring-offset-surface' : ''
                      }`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-full bg-elevated/65 px-4 py-2 text-xs text-ink-secondary overflow-hidden min-h-[34px] flex items-center">
          <AnimatePresence mode="wait" initial={false}>
            {selectedDay ? (
              <motion.div
                key={selectedDay.dateKey}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
                className="w-full flex items-center justify-between gap-2"
              >
                <span className="font-semibold text-ink">
                  {formatDateDisplay(selectedDay.dateKey, lang, 'full')}
                </span>
                <span className="tabular-nums">
                  {formatNumberLocale(selectedDay.count, lang, 0)} {t.task} ·{' '}
                  {formatNumberLocale(selectedDay.xp, lang, 0)} XP
                </span>
              </motion.div>
            ) : (
              <motion.span
                key="hint"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-ink-muted"
              >
                {t.heatmapEmptyHint}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* XP Activity Chart with 7d / 30d Pill Toggle */}
      <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">{t.activityChartTitle}</h2>
          <div className="inline-flex items-center p-1 rounded-full bg-elevated/80 border border-line">
            <button
              type="button"
              onClick={() => setRange('7d')}
              className={`min-h-[30px] px-3.5 rounded-full text-xs font-semibold transition-all ${
                range === '7d' ? 'bg-accent text-on-accent shadow-xs' : 'text-ink-secondary'
              }`}
            >
              {t.range7d}
            </button>
            <button
              type="button"
              onClick={() => setRange('30d')}
              className={`min-h-[30px] px-3.5 rounded-full text-xs font-semibold transition-all ${
                range === '30d' ? 'bg-accent text-on-accent shadow-xs' : 'text-ink-secondary'
              }`}
            >
              {t.range30d}
            </button>
          </div>
        </div>

        <div className="h-56 w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis
                dataKey="name"
                tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                axisLine={false}
                tickLine={false}
                interval={range === '30d' ? 4 : 0}
              />
              <YAxis
                tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                axisLine={false}
                tickLine={false}
                width={32}
              />
              <Tooltip
                cursor={{ fill: 'rgba(59, 130, 246, 0.14)' }}
                contentStyle={{
                  backgroundColor: 'var(--am-paper)',
                  borderColor: 'var(--am-hair)',
                  borderRadius: '18px',
                  fontSize: '12px',
                  color: 'var(--am-ink)',
                }}
                labelStyle={{ color: 'var(--am-muted)', fontWeight: 600 }}
                itemStyle={{ color: 'var(--am-action)', fontWeight: 700 }}
              />
              <Bar dataKey="xp" name="XP" fill="var(--am-action)" radius={[9, 9, 3, 3]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Badges / Achievements */}
      <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">{t.badgesTitle}</h2>
          <span className="text-xs font-semibold text-accent tabular-nums">
            {formatNumberLocale(unlockedCount, lang, 0)} / {formatNumberLocale(stats.badges.length, lang, 0)}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {stats.badges.map((badge) => (
            <motion.div
              key={badge.id}
              whileHover={badge.unlocked ? { y: -4, scale: 1.03 } : { x: [0, -2, 2, 0] }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_BOUNCE}
              onClick={() => hapticTick(badge.unlocked ? 10 : 5)}
              className={`rounded-2xl border p-3.5 text-center space-y-2 cursor-pointer transition-colors ${
                badge.unlocked
                  ? 'am-badge-shine border-accent/45 bg-accent-soft/45 shadow-xs'
                  : 'border-line bg-elevated/40 opacity-68'
              }`}
            >
              <div
                className={`mx-auto h-11 w-11 rounded-full flex items-center justify-center ${
                  badge.unlocked
                    ? 'bg-accent text-on-accent shadow-sm'
                    : 'bg-elevated text-ink-muted'
                }`}
              >
                {badge.unlocked ? (
                  <BadgeIcon icon={badge.icon} className="h-5 w-5" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
              </div>
              <div className="text-xs font-bold text-ink">
                {lang === 'fa' ? badge.titleFa : badge.titleEn}
              </div>
              <div className="text-[10px] text-ink-secondary leading-snug">
                {lang === 'fa' ? badge.descFa : badge.descEn}
              </div>
              <div className="text-[10px] font-semibold text-ink-muted tabular-nums">
                {badge.unlocked
                  ? t.unlockedLabel
                  : lang === 'fa'
                    ? badge.progressTextFa
                    : badge.progressTextEn}
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Bottom 2-Column Split: Category Breakdown + Recent Completed Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {realCatBreakdown.length > 0 && (
          <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-ink">{t.categoryBreakdown}</h2>
            <div className="space-y-3">
              {realCatBreakdown.map(({ cat, avg, count }) => (
                <div key={cat.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 font-semibold text-ink">
                      <CategoryIcon name={cat.icon} color={cat.color} className="h-4 w-4" />
                      {getCategoryLabel(cat, lang)}
                      <span className="text-ink-muted font-normal tabular-nums">
                        ({formatNumberLocale(count, lang, 0)})
                      </span>
                    </span>
                    <span className="font-bold text-ink tabular-nums">
                      {formatNumberLocale(avg, lang, 0)}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-elevated overflow-hidden">
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{ width: `${avg}%`, backgroundColor: cat.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-3">
          <h2 className="text-base font-bold text-ink">{t.recentActivityTitle}</h2>
          {stats.recentCompleted.length === 0 ? (
            <p className="text-xs text-ink-muted py-4">{t.noRecentActivity}</p>
          ) : (
            <div className="divide-y divide-line">
              {stats.recentCompleted.map((tk) => (
                <div key={tk.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CheckCircle2 className="h-4 w-4 text-accent shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-ink truncate">{tk.title}</div>
                      <div className="text-[11px] text-ink-muted tabular-nums">
                        {formatDateDisplay(tk.completedDate, lang, 'short')}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-accent tabular-nums shrink-0">
                    +{formatNumberLocale(tk.xp, lang, 0)} XP
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
