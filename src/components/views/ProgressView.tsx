import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  CheckCheck,
  Compass,
  Flame,
  Footprints,
  Lock,
  Star,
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
import { type BadgeStatus, getGoalTreeProgress } from '../../lib/gamification';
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

export const ProgressView: React.FC = () => {
  const { t, lang } = usePreferences();
  const { categories, goals } = useWorkspace();
  const { sprints, tasks, stats } = useGoalTree();

  const chartData = useMemo(() => {
    return stats.dailyActivity.map((d) => ({
      name: formatDateDisplay(d.dateKey, lang, 'short'),
      xp: d.xp,
      count: d.count,
    }));
  }, [stats.dailyActivity, lang]);

  const catBreakdown = useMemo(() => {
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
    <div className="space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">{t.navProgress}</h1>

      {/* Level & XP Hero */}
      <section className="rounded-3xl glass-card p-6 space-y-5">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-full bg-gradient-to-br from-cyan-500/25 to-emerald-400/25 border-2 border-accent/50 flex flex-col items-center justify-center shrink-0">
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
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
            <div className="mt-1 text-xs text-ink-muted tabular-nums">
              {formatNumberLocale(stats.level.currentLevelXp, lang, 0)} /{' '}
              {formatNumberLocale(stats.level.nextLevelXp, lang, 0)} XP
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-line">
          {[
            { label: t.statsTasksDone, value: stats.completedTasks, color: 'text-cyan-500' },
            { label: t.statsSprintsDone, value: stats.completedSprints, color: 'text-emerald-500' },
            { label: t.statsGoalsDone, value: stats.completedGoals, color: 'text-amber-500' },
            { label: t.statsStreak, value: `${stats.streak} ${t.days}`, color: 'text-orange-500' },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl bg-elevated/60 p-3.5">
              <div className="text-[11px] text-ink-muted">{item.label}</div>
              <div className={`mt-1 text-xl font-extrabold tabular-nums ${item.color}`}>
                {typeof item.value === 'number'
                  ? formatNumberLocale(item.value, lang, 0)
                  : item.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Weekly XP Bar Chart */}
      <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-ink">{t.weeklyActivityTitle}</h2>
        <div className="h-52 w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={32} />
              <Tooltip
                cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                contentStyle={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  borderRadius: '16px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="xp" name="XP" fill="var(--accent-main)" radius={[10, 10, 4, 4]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Badges / Achievements */}
      <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">{t.badgesTitle}</h2>
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-accent-soft text-accent tabular-nums">
            {formatNumberLocale(unlockedCount, lang, 0)} / {formatNumberLocale(stats.badges.length, lang, 0)}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {stats.badges.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-2xl border p-3.5 text-center space-y-2 transition-all ${
                badge.unlocked
                  ? 'border-accent/40 bg-accent-soft/40'
                  : 'border-line bg-elevated/35 opacity-60'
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
              <div className="inline-flex px-2 py-0.5 rounded-full bg-surface/80 text-[10px] font-semibold text-ink-muted tabular-nums">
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

      {/* Category Progress */}
      {catBreakdown.length > 0 && (
        <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-ink">{t.categoryBreakdown}</h2>
          <div className="space-y-3">
            {catBreakdown.map(({ cat, avg, count }) => (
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
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${avg}%`, backgroundColor: cat.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
