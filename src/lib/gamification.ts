import { addDays, diffDays, todayDateKey } from './calendar';
import type { Goal, Sprint, TaskDifficulty, TaskItem } from './types';

export const DIFFICULTY_XP: Record<TaskDifficulty, number> = {
  easy: 15,
  medium: 30,
  hard: 50,
};

export const SPRINT_BONUS_XP = 100;
export const GOAL_BONUS_XP = 300;

export function getTaskProgressPct(task: TaskItem): number {
  if (task.completed || task.status === 'completed') return 100;
  if (task.kind === 'check') return task.completed ? 100 : 0;
  const target = Math.max(1, task.targetValue);
  return Math.max(0, Math.min(100, Math.round((task.currentValue / target) * 100)));
}

export function getSprintProgressPct(sprintId: string, tasks: TaskItem[]): {
  pct: number;
  doneCount: number;
  totalCount: number;
  isComplete: boolean;
} {
  const activeTasks = tasks.filter((t) => t.sprintId === sprintId && t.status !== 'archived');
  if (activeTasks.length === 0) {
    return { pct: 0, doneCount: 0, totalCount: 0, isComplete: false };
  }
  const doneCount = activeTasks.filter((t) => t.completed || t.status === 'completed').length;
  const sum = activeTasks.reduce((acc, t) => acc + getTaskProgressPct(t), 0);
  const pct = Math.round(sum / activeTasks.length);
  return {
    pct,
    doneCount,
    totalCount: activeTasks.length,
    isComplete: doneCount === activeTasks.length && activeTasks.length > 0,
  };
}

export function getGoalTreeProgress(
  goal: Goal,
  sprints: Sprint[],
  tasks: TaskItem[]
): {
  pct: number;
  sprintDone: number;
  sprintTotal: number;
  taskDone: number;
  taskTotal: number;
  isComplete: boolean;
} {
  const gSprints = sprints.filter((s) => s.goalId === goal.id && s.status !== 'archived');
  const gTasks = tasks.filter((t) => t.goalId === goal.id && t.status !== 'archived');

  if (gSprints.length === 0 && gTasks.length === 0) {
    const manual = Math.max(0, Math.min(100, Math.round(goal.manualProgress || 0)));
    return {
      pct: goal.status === 'completed' ? 100 : manual,
      sprintDone: 0,
      sprintTotal: 0,
      taskDone: 0,
      taskTotal: 0,
      isComplete: goal.status === 'completed',
    };
  }

  let sprintDone = 0;
  let pct = 0;

  if (gSprints.length > 0) {
    const sprintStats = gSprints.map((s) => getSprintProgressPct(s.id, gTasks));
    sprintDone = sprintStats.filter((st) => st.isComplete || st.totalCount > 0 && st.pct >= 100).length;
    const populated = sprintStats.filter((st) => st.totalCount > 0);
    pct = populated.length
      ? Math.round(populated.reduce((a, b) => a + b.pct, 0) / populated.length)
      : Math.round(gSprints.filter((s) => s.status === 'completed').length / gSprints.length * 100);
  } else {
    pct = Math.round(gTasks.reduce((a, t) => a + getTaskProgressPct(t), 0) / gTasks.length);
  }

  const taskDone = gTasks.filter((t) => t.completed || t.status === 'completed').length;
  const isComplete =
    goal.status === 'completed' ||
    (gTasks.length > 0 && taskDone === gTasks.length && (gSprints.length === 0 || sprintDone === gSprints.length));

  return {
    pct: isComplete ? 100 : pct,
    sprintDone,
    sprintTotal: gSprints.length,
    taskDone,
    taskTotal: gTasks.length,
    isComplete,
  };
}

export interface LevelInfo {
  level: number;
  totalXp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
}

export function computeLevel(totalXp: number): LevelInfo {
  const safeXp = Math.max(0, Math.round(totalXp));
  let level = 1;
  let remaining = safeXp;
  let cost = 100;
  while (remaining >= cost) {
    remaining -= cost;
    level += 1;
    cost = 100 + (level - 1) * 50;
  }
  return {
    level,
    totalXp: safeXp,
    currentLevelXp: remaining,
    nextLevelXp: cost,
    progressPct: Math.min(100, Math.round((remaining / cost) * 100)),
  };
}

export interface BadgeStatus {
  id: string;
  icon: 'Footprints' | 'Compass' | 'Zap' | 'Trophy' | 'Flame' | 'Award' | 'Star' | 'CheckCheck';
  titleFa: string;
  titleEn: string;
  descFa: string;
  descEn: string;
  unlocked: boolean;
  progressTextFa: string;
  progressTextEn: string;
}

export interface ActivityDay {
  dateKey: string;
  xp: number;
  count: number;
}

export interface GamificationStats {
  totalXp: number;
  taskXp: number;
  sprintBonusXp: number;
  goalBonusXp: number;
  level: LevelInfo;
  completedTasks: number;
  totalTasks: number;
  completedSprints: number;
  totalSprints: number;
  completedGoals: number;
  totalGoals: number;
  streak: number;
  completedToday: number;
  onTimeRate: number;
  thisWeekXp: number;
  lastWeekXp: number;
  dailyActivity: ActivityDay[];
  activity30d: ActivityDay[];
  heatmapDays: ActivityDay[];
  recentCompleted: TaskItem[];
  badges: BadgeStatus[];
}

export function getSprintTimePace(sprint: Sprint, todayKey = todayDateKey()): {
  elapsedDays: number;
  totalDays: number;
  expectedPct: number;
  isEnded: boolean;
  isUpcoming: boolean;
} {
  const totalDays = Math.max(1, diffDays(sprint.startDate, sprint.endDate) + 1);
  if (todayKey < sprint.startDate) {
    return { elapsedDays: 0, totalDays, expectedPct: 0, isEnded: false, isUpcoming: true };
  }
  if (todayKey > sprint.endDate) {
    return { elapsedDays: totalDays, totalDays, expectedPct: 100, isEnded: true, isUpcoming: false };
  }
  const elapsedDays = Math.max(1, Math.min(totalDays, diffDays(sprint.startDate, todayKey) + 1));
  return {
    elapsedDays,
    totalDays,
    expectedPct: Math.min(100, Math.round((elapsedDays / totalDays) * 100)),
    isEnded: false,
    isUpcoming: false,
  };
}

export function computeTaskStreak(tasks: TaskItem[]): number {
  const dates = new Set(
    tasks
      .filter((t) => (t.completed || t.status === 'completed') && t.completedDate)
      .map((t) => t.completedDate)
  );
  if (dates.size === 0) return 0;

  const today = todayDateKey();
  const yesterday = addDays(today, -1);
  let cursor = dates.has(today) ? today : dates.has(yesterday) ? yesterday : '';
  if (!cursor) return 0;

  let streak = 0;
  while (dates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function computeGamificationStats(
  goals: Goal[],
  sprints: Sprint[],
  tasks: TaskItem[]
): GamificationStats {
  const activeGoals = goals.filter((g) => g.status !== 'archived');
  const activeSprints = sprints.filter((s) => s.status !== 'archived');
  const activeTasks = tasks.filter((t) => t.status !== 'archived');

  const doneTasks = activeTasks.filter((t) => t.completed || t.status === 'completed');
  const taskXp = doneTasks.reduce((acc, t) => acc + (t.xp || DIFFICULTY_XP[t.difficulty] || 20), 0);

  const completedSprints = activeSprints.filter(
    (s) => s.status === 'completed' || getSprintProgressPct(s.id, activeTasks).isComplete
  ).length;
  const sprintBonusXp = completedSprints * SPRINT_BONUS_XP;

  const completedGoals = activeGoals.filter(
    (g) => getGoalTreeProgress(g, activeSprints, activeTasks).isComplete
  ).length;
  const goalBonusXp = completedGoals * GOAL_BONUS_XP;

  const totalXp = taskXp + sprintBonusXp + goalBonusXp;
  const level = computeLevel(totalXp);
  const streak = computeTaskStreak(activeTasks);
  const today = todayDateKey();
  const completedToday = doneTasks.filter((t) => t.completedDate === today).length;

  const byDate = new Map<string, { xp: number; count: number }>();
  for (const tk of doneTasks) {
    if (!tk.completedDate) continue;
    const prev = byDate.get(tk.completedDate) || { xp: 0, count: 0 };
    byDate.set(tk.completedDate, {
      xp: prev.xp + (tk.xp || DIFFICULTY_XP[tk.difficulty] || 20),
      count: prev.count + 1,
    });
  }

  const dailyActivity: ActivityDay[] = [];
  for (let i = -6; i <= 0; i++) {
    const dk = addDays(today, i);
    const val = byDate.get(dk) || { xp: 0, count: 0 };
    dailyActivity.push({ dateKey: dk, xp: val.xp, count: val.count });
  }

  const activity30d: ActivityDay[] = [];
  for (let i = -29; i <= 0; i++) {
    const dk = addDays(today, i);
    const val = byDate.get(dk) || { xp: 0, count: 0 };
    activity30d.push({ dateKey: dk, xp: val.xp, count: val.count });
  }

  const heatmapDays: ActivityDay[] = [];
  for (let i = -83; i <= 0; i++) {
    const dk = addDays(today, i);
    const val = byDate.get(dk) || { xp: 0, count: 0 };
    heatmapDays.push({ dateKey: dk, xp: val.xp, count: val.count });
  }

  const thisWeekXp = dailyActivity.reduce((a, d) => a + d.xp, 0);
  let lastWeekXp = 0;
  for (let i = -13; i <= -7; i++) {
    lastWeekXp += byDate.get(addDays(today, i))?.xp || 0;
  }

  const datedDone = doneTasks.filter((t) => t.completedDate && t.dueDate);
  const onTimeCount = datedDone.filter((t) => t.completedDate <= t.dueDate).length;
  const onTimeRate = datedDone.length > 0 ? Math.round((onTimeCount / datedDone.length) * 100) : 100;

  const recentCompleted = [...doneTasks]
    .filter((t) => t.completedDate)
    .sort((a, b) => b.completedDate.localeCompare(a.completedDate))
    .slice(0, 12);

  const badges: BadgeStatus[] = [
    {
      id: 'first_task',
      icon: 'Footprints',
      titleFa: 'اولین قدم',
      titleEn: 'First Step',
      descFa: 'اولین تسک را تکمیل کنید',
      descEn: 'Complete your first task',
      unlocked: doneTasks.length >= 1,
      progressTextFa: `${Math.min(doneTasks.length, 1)} / ۱`,
      progressTextEn: `${Math.min(doneTasks.length, 1)} / 1`,
    },
    {
      id: 'planner',
      icon: 'Compass',
      titleFa: 'طراح مدار',
      titleEn: 'Orbit Planner',
      descFa: 'یک هدف و یک اسپرینت بسازید',
      descEn: 'Create a goal and a sprint',
      unlocked: activeGoals.length >= 1 && activeSprints.length >= 1,
      progressTextFa: `${activeSprints.length >= 1 && activeGoals.length >= 1 ? '۱' : '۰'} / ۱`,
      progressTextEn: `${activeSprints.length >= 1 && activeGoals.length >= 1 ? '1' : '0'} / 1`,
    },
    {
      id: 'first_sprint',
      icon: 'Zap',
      titleFa: 'اسپرینتر',
      titleEn: 'Sprinter',
      descFa: 'یک اسپرینت را ۱۰۰٪ کامل کنید',
      descEn: 'Complete 1 full sprint',
      unlocked: completedSprints >= 1,
      progressTextFa: `${Math.min(completedSprints, 1)} / ۱`,
      progressTextEn: `${Math.min(completedSprints, 1)} / 1`,
    },
    {
      id: 'first_goal',
      icon: 'Trophy',
      titleFa: 'فتح قله',
      titleEn: 'Peak Reached',
      descFa: 'یک هدف بزرگ را به پایان برسانید',
      descEn: 'Finish a complete goal',
      unlocked: completedGoals >= 1,
      progressTextFa: `${Math.min(completedGoals, 1)} / ۱`,
      progressTextEn: `${Math.min(completedGoals, 1)} / 1`,
    },
    {
      id: 'streak_3',
      icon: 'Flame',
      titleFa: 'پشتکار ۳ روزه',
      titleEn: '3-Day Streak',
      descFa: '۳ روز پیاپی تسک انجام دهید',
      descEn: 'Complete tasks 3 days in a row',
      unlocked: streak >= 3,
      progressTextFa: `${Math.min(streak, 3)} / ۳`,
      progressTextEn: `${Math.min(streak, 3)} / 3`,
    },
    {
      id: 'streak_7',
      icon: 'Award',
      titleFa: 'آتشین ۷ روزه',
      titleEn: '7-Day Streak',
      descFa: '۷ روز پیاپی فعال بمانید',
      descEn: 'Stay active 7 days straight',
      unlocked: streak >= 7,
      progressTextFa: `${Math.min(streak, 7)} / ۷`,
      progressTextEn: `${Math.min(streak, 7)} / 7`,
    },
    {
      id: 'ten_tasks',
      icon: 'CheckCheck',
      titleFa: '۱۰ تسک موفق',
      titleEn: 'Task Master',
      descFa: '۱۰ تسک را کامل کنید',
      descEn: 'Complete 10 tasks',
      unlocked: doneTasks.length >= 10,
      progressTextFa: `${Math.min(doneTasks.length, 10)} / ۱۰`,
      progressTextEn: `${Math.min(doneTasks.length, 10)} / 10`,
    },
    {
      id: 'level_3',
      icon: 'Star',
      titleFa: 'ستاره در حال رشد',
      titleEn: 'Rising Star',
      descFa: 'به سطح ۳ برسید',
      descEn: 'Reach Level 3',
      unlocked: level.level >= 3,
      progressTextFa: `سطح ${level.level} / ۳`,
      progressTextEn: `Lv ${level.level} / 3`,
    },
  ];

  return {
    totalXp,
    taskXp,
    sprintBonusXp,
    goalBonusXp,
    level,
    completedTasks: doneTasks.length,
    totalTasks: activeTasks.length,
    completedSprints,
    totalSprints: activeSprints.length,
    completedGoals,
    totalGoals: activeGoals.length,
    streak,
    completedToday,
    onTimeRate,
    thisWeekXp,
    lastWeekXp,
    dailyActivity,
    activity30d,
    heatmapDays,
    recentCompleted,
    badges,
  };
}

export interface GoalTemplate {
  id: string;
  categoryId: string;
  titleFa: string;
  titleEn: string;
  sprintTitleFa: string;
  sprintTitleEn: string;
  tasks: Array<{
    titleFa: string;
    titleEn: string;
    kind: 'check' | 'progress';
    targetValue: number;
    unitLabelFa: string;
    unitLabelEn: string;
    difficulty: TaskDifficulty;
  }>;
}

export const GOAL_TEMPLATES: GoalTemplate[] = [
  {
    id: 'saving',
    categoryId: 'financial',
    titleFa: 'پس‌انداز و نظم مالی',
    titleEn: 'Savings & Financial Order',
    sprintTitleFa: 'اسپرینت ۱: شروع و کنترل خرج',
    sprintTitleEn: 'Sprint 1: Kickoff & Budget Control',
    tasks: [
      { titleFa: 'ثبت هزینه‌های هفتگی', titleEn: 'Log weekly expenses', kind: 'progress', targetValue: 4, unitLabelFa: 'هفته', unitLabelEn: 'wk', difficulty: 'easy' },
      { titleFa: 'انتقال مبلغ پس‌انداز', titleEn: 'Transfer savings amount', kind: 'check', targetValue: 1, unitLabelFa: '', unitLabelEn: '', difficulty: 'medium' },
      { titleFa: 'لغو یک اشتراک اضافی', titleEn: 'Cancel one unused subscription', kind: 'check', targetValue: 1, unitLabelFa: '', unitLabelEn: '', difficulty: 'easy' },
    ],
  },
  {
    id: 'learning',
    categoryId: 'study',
    titleFa: 'یادگیری یک مهارت جدید',
    titleEn: 'Master a New Skill',
    sprintTitleFa: 'اسپرینت ۱: پایه‌سازی',
    sprintTitleEn: 'Sprint 1: Foundations',
    tasks: [
      { titleFa: 'مطالعه یا دیدن آموزش', titleEn: 'Study / watch lessons', kind: 'progress', targetValue: 10, unitLabelFa: 'ساعت', unitLabelEn: 'hrs', difficulty: 'medium' },
      { titleFa: 'انجام یک تمرین عملی', titleEn: 'Complete a practice exercise', kind: 'check', targetValue: 1, unitLabelFa: '', unitLabelEn: '', difficulty: 'hard' },
      { titleFa: 'خلاصه‌نویسی نکات کلیدی', titleEn: 'Summarize key notes', kind: 'check', targetValue: 1, unitLabelFa: '', unitLabelEn: '', difficulty: 'easy' },
    ],
  },
  {
    id: 'health',
    categoryId: 'personal',
    titleFa: 'سلامت و انرژی بیشتر',
    titleEn: 'Fitness & Better Energy',
    sprintTitleFa: 'اسپرینت ۱: ساخت روتین ۲ هفته‌ای',
    sprintTitleEn: 'Sprint 1: Build a 2-Week Routine',
    tasks: [
      { titleFa: 'جلسات ورزش یا پیاده‌روی', titleEn: 'Workout or walk sessions', kind: 'progress', targetValue: 6, unitLabelFa: 'جلسه', unitLabelEn: 'sess', difficulty: 'medium' },
      { titleFa: 'خواب به‌موقع ۳ شب پشت‌سرهم', titleEn: 'Sleep on time 3 nights', kind: 'progress', targetValue: 3, unitLabelFa: 'شب', unitLabelEn: 'nights', difficulty: 'easy' },
    ],
  },
  {
    id: 'career',
    categoryId: 'career',
    titleFa: 'پیشبرد پروژه شغلی',
    titleEn: 'Ship a Career Project',
    sprintTitleFa: 'اسپرینت ۱: طراحی و نسخه اولیه',
    sprintTitleEn: 'Sprint 1: Plan & First Draft',
    tasks: [
      { titleFa: 'نوشتن چک‌لیست مراحل پروژه', titleEn: 'Outline project milestones', kind: 'check', targetValue: 1, unitLabelFa: '', unitLabelEn: '', difficulty: 'easy' },
      { titleFa: 'ساخت نسخه اولیه (MVP)', titleEn: 'Build first working draft', kind: 'check', targetValue: 1, unitLabelFa: '', unitLabelEn: '', difficulty: 'hard' },
      { titleFa: 'گرفتن بازخورد و اصلاح', titleEn: 'Collect feedback & iterate', kind: 'check', targetValue: 1, unitLabelFa: '', unitLabelEn: '', difficulty: 'medium' },
    ],
  },
];
