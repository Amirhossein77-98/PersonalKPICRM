import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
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
import { formatDateDisplay, formatNumberLocale } from '../../lib/calendar';
import { type ActivityDay, type BadgeStatus, getGoalTreeProgress } from '../../lib/gamification';
import { getCategoryLabel } from '../../lib/i18n';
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
  if (xp <= 0) return 'bg-elevated/85 border-line/50';
  if (xp < 30) return 'bg-cyan-500/28 border-cyan-500/35';
  if (xp < 60) return 'bg-cyan-500/52 border-cyan-500/55';
  if (xp < 100) return 'bg-emerald-500/70 border-emerald-500/75';
  return 'bg-emerald-500 border-emerald-400';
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

      {/* Level & XP Hero + Analytical KPI Strip */}
      <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-full bg-gradient-to-br from-cyan-500/25 to-emerald-400/25 border-2 border-accent/55 flex flex-col items-center justify-center shrink-0">
            <span className="text-[9px] font-bold text-accent uppercase">{t.levelLabel}</span>
            <span className="text-2xl font-extrabold text-ink leading-none tabular-nums">
              {formatNumberLocale(stats.level.level, lang, 0)}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-lg font-bold text-ink tabular-nums">
              {formatNumberLocale(stats.totalXp, lang, 0)} {t.xpLabel}
            </div>
            <div className="mt-2 h-3 w-full rounded-full bg-elevated overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400"
                initial={{ width: 0 }}
                animate={{ width: `${stats.level.progressPct}%` }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
            <div className="mt-1 text-xs text-ink-muted tabular-nums">
              {formatNumberLocale(stats.level.currentLevelXp, lang, 0)} /{' '}
              {formatNumberLocale(stats.level.nextLevelXp, lang, 0)} XP
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-4 border-t border-line">
          <div className="rounded-2xl bg-elevated/65 p-3">
            <div className="text-[11px] text-ink-muted">{t.statsTasksDone}</div>
            <div className="mt-1 text-lg font-extrabold tabular-nums text-cyan-600 dark:text-cyan-400">
              {formatNumberLocale(stats.completedTasks, lang, 0)}
            </div>
          </div>
          <div className="rounded-2xl bg-elevated/65 p-3">
            <div className="text-[11px] text-ink-muted">{t.statsSprintsDone}</div>
            <div className="mt-1 text-lg font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatNumberLocale(stats.completedSprints, lang, 0)}
            </div>
          </div>
          <div className="rounded-2xl bg-elevated/65 p-3">
            <div className="text-[11px] text-ink-muted">{t.statsGoalsDone}</div>
            <div className="mt-1 text-lg font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
              {formatNumberLocale(stats.completedGoals, lang, 0)}
            </div>
          </div>
          <div className="rounded-2xl bg-elevated/65 p-3">
            <div className="text-[11px] text-ink-muted">{t.statsStreak}</div>
            <div className="mt-1 text-lg font-extrabold tabular-nums text-orange-600 dark:text-orange-400">
              {formatNumberLocale(stats.streak, lang, 0)} {t.days}
            </div>
          </div>
          <div className="rounded-2xl bg-elevated/65 p-3">
            <div className="text-[11px] text-ink-muted">{t.onTimeRateLabel}</div>
            <div className="mt-1 text-lg font-extrabold tabular-nums text-ink">
              {formatNumberLocale(stats.onTimeRate, lang, 0)}%
            </div>
          </div>
          <div className="rounded-2xl bg-elevated/65 p-3">
            <div className="text-[11px] text-ink-muted">{t.vsLastWeekLabel}</div>
            <div
              className={`mt-1 text-lg font-extrabold tabular-nums inline-flex items-center gap-1 ${
                weekDelta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {weekDelta >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
              <span>
                {weekDelta >= 0 ? '+' : ''}
                {formatNumberLocale(weekDeltaPct, lang, 0)}%
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 12-Week Activity Heatmap */}
      <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">{t.heatmapTitle}</h2>
          <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
            <span>{t.heatmapLess}</span>
            <span className="h-3 w-3 rounded-[4px] border bg-elevated/85 border-line/50" />
            <span className="h-3 w-3 rounded-[4px] border bg-cyan-500/28 border-cyan-500/35" />
            <span className="h-3 w-3 rounded-[4px] border bg-cyan-500/52 border-cyan-500/55" />
            <span className="h-3 w-3 rounded-[4px] border bg-emerald-500/70 border-emerald-500/75" />
            <span className="h-3 w-3 rounded-[4px] border bg-emerald-500 border-emerald-400" />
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
                    <button
                      key={day.dateKey}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      title={`${formatDateDisplay(day.dateKey, lang, 'short')}: ${day.count} / ${day.xp} XP`}
                      className={`h-4 w-4 sm:h-[18px] sm:w-[18px] rounded-[5px] border transition-transform hover:scale-110 ${heatLevelClass(day.xp)} ${
                        active ? 'ring-2 ring-ink ring-offset-1 ring-offset-surface' : ''
                      }`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-full bg-elevated/65 px-4 py-2 text-xs text-ink-secondary flex items-center justify-between gap-2">
          {selectedDay ? (
            <>
              <span className="font-semibold text-ink">
                {formatDateDisplay(selectedDay.dateKey, lang, 'full')}
              </span>
              <span className="tabular-nums">
                {formatNumberLocale(selectedDay.count, lang, 0)} {t.task} ·{' '}
                {formatNumberLocale(selectedDay.xp, lang, 0)} XP
              </span>
            </>
          ) : (
            <span className="text-ink-muted">{t.heatmapEmptyHint}</span>
          )}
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
                cursor={{ fill: 'rgba(148, 163, 184, 0.14)' }}
                contentStyle={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  borderRadius: '14px',
                  fontSize: '12px',
                  color: 'var(--text-primary)',
                }}
                labelStyle={{ color: 'var(--text-secondary)', fontWeight: 600 }}
                itemStyle={{ color: 'var(--accent-main)', fontWeight: 700 }}
              />
              <Bar dataKey="xp" name="XP" fill="var(--accent-main)" radius={[8, 8, 3, 3]} />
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
            <div
              key={badge.id}
              className={`rounded-2xl border p-3.5 text-center space-y-2 transition-all ${
                badge.unlocked
                  ? 'border-accent/45 bg-accent-soft/45'
                  : 'border-line bg-elevated/40 opacity-65'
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
            </div>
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
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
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
