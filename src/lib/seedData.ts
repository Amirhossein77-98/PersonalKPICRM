import { addDays, todayDateKey } from './calendar';
import type { EntityLink, Goal, KPI, Language, TargetItem } from './types';

export function buildSampleWorkspace(uid: string, lang: Language) {
  const today = todayDateKey();
  const s30 = addDays(today, -30);
  const e60 = addDays(today, 60);
  const s45 = addDays(today, -45);
  const e45 = addDays(today, 45);
  const s14 = addDays(today, -14);
  const e16 = addDays(today, 16);

  const goals: Array<Omit<Goal, 'createdAt' | 'updatedAt'>> = [
    {
      id: 'sample_goal_finance',
      ownerId: uid,
      title: lang === 'fa' ? 'استقلال مالی و پس‌انداز فصل' : 'Quarterly Financial Cushion',
      description:
        lang === 'fa'
          ? 'افزایش پس‌انداز قابل دسترس همراه با کنترل هزینه‌های غیرضروری'
          : 'Build emergency savings while trimming discretionary spending',
      horizon: 'quarterly',
      startDate: s30,
      endDate: e60,
      categoryIds: ['financial', 'expense'],
      manualProgress: 42,
      progressMode: 'auto',
      status: 'active',
      isSample: true,
    },
    {
      id: 'sample_goal_career',
      ownerId: uid,
      title: lang === 'fa' ? 'رشد شغلی و تسلط بر معماری محصول' : 'Career Growth & System Mastery',
      description:
        lang === 'fa'
          ? 'تکمیل پروژه کلیدی کاری و یادگیری عمیق هفتگی'
          : 'Ship key work milestone paired with deep weekly study blocks',
      horizon: 'quarterly',
      startDate: s45,
      endDate: e45,
      categoryIds: ['career', 'work', 'study'],
      manualProgress: 56,
      progressMode: 'auto',
      status: 'active',
      isSample: true,
    },
    {
      id: 'sample_goal_life',
      ownerId: uid,
      title: lang === 'fa' ? 'تعادل جسمی و کیفیت روابط' : 'Health & Relationships Balance',
      description:
        lang === 'fa'
          ? 'ورزش منظم و اختصاص زمان باکیفیت به خانواده و دوستان'
          : 'Consistent movement and intentional weekly time with loved ones',
      horizon: 'monthly',
      startDate: s14,
      endDate: e16,
      categoryIds: ['personal', 'relationships'],
      manualProgress: 60,
      progressMode: 'auto',
      status: 'active',
      isSample: true,
    },
  ];

  const kpis: Array<Omit<KPI, 'createdAt' | 'updatedAt'>> = [
    {
      id: 'sample_kpi_savings',
      ownerId: uid,
      title: lang === 'fa' ? 'پس‌انداز تجمعی' : 'Total Savings',
      description: lang === 'fa' ? 'موجودی صندوق پس‌انداز' : 'Reserve savings account balance',
      unitType: 'currency',
      unitLabel: lang === 'fa' ? 'میلیون' : 'USD',
      direction: 'increase',
      startValue: 0,
      currentValue: lang === 'fa' ? 42 : 4200,
      targetValue: lang === 'fa' ? 100 : 10000,
      startDate: s30,
      endDate: e60,
      cadence: 'weekly',
      categoryIds: ['financial'],
      recentSnapshots: [
        { dateKey: s30, value: 0 },
        { dateKey: addDays(s30, 7), value: lang === 'fa' ? 9 : 900 },
        { dateKey: addDays(s30, 14), value: lang === 'fa' ? 21 : 2100 },
        { dateKey: addDays(s30, 21), value: lang === 'fa' ? 30 : 3000 },
        { dateKey: today, value: lang === 'fa' ? 42 : 4200 },
      ],
      status: 'active',
      isSample: true,
    },
    {
      id: 'sample_kpi_expense',
      ownerId: uid,
      title: lang === 'fa' ? 'کاهش هزینه متفرقه ماهانه' : 'Monthly Discretionary Spend',
      description: lang === 'fa' ? 'کمتر کردن خریدهای غیراولویّت' : 'Lower non-essential monthly expenses',
      unitType: 'currency',
      unitLabel: lang === 'fa' ? 'میلیون' : 'USD',
      direction: 'decrease',
      startValue: lang === 'fa' ? 25 : 1800,
      currentValue: lang === 'fa' ? 19 : 1380,
      targetValue: lang === 'fa' ? 10 : 800,
      startDate: s30,
      endDate: e60,
      cadence: 'weekly',
      categoryIds: ['expense', 'financial'],
      recentSnapshots: [
        { dateKey: s30, value: lang === 'fa' ? 25 : 1800 },
        { dateKey: addDays(s30, 10), value: lang === 'fa' ? 23 : 1650 },
        { dateKey: addDays(s30, 20), value: lang === 'fa' ? 21 : 1510 },
        { dateKey: today, value: lang === 'fa' ? 19 : 1380 },
      ],
      status: 'active',
      isSample: true,
    },
    {
      id: 'sample_kpi_study',
      ownerId: uid,
      title: lang === 'fa' ? 'ساعت مطالعه و آموزش تخصصی' : 'Deep Study Hours',
      description: lang === 'fa' ? 'جمع ساعات یادگیری مستند' : 'Focused skill-building hours logged',
      unitType: 'time',
      unitLabel: lang === 'fa' ? 'ساعت' : 'hrs',
      direction: 'increase',
      startValue: 0,
      currentValue: 48,
      targetValue: 120,
      startDate: s45,
      endDate: e45,
      cadence: 'weekly',
      categoryIds: ['study', 'career'],
      recentSnapshots: [
        { dateKey: s45, value: 0 },
        { dateKey: addDays(s45, 15), value: 18 },
        { dateKey: addDays(s45, 30), value: 34 },
        { dateKey: today, value: 48 },
      ],
      status: 'active',
      isSample: true,
    },
  ];

  const targets: Array<Omit<TargetItem, 'createdAt' | 'updatedAt'>> = [
    {
      id: 'sample_target_deepwork',
      ownerId: uid,
      title: lang === 'fa' ? '۲ ساعت کار عمیق بدون اعلان' : '2h Focused Deep Work',
      description: lang === 'fa' ? 'تمرکز پیوسته روی اولویت اصلی روز' : 'Uninterrupted block on top work priority',
      recurrence: 'daily',
      targetValue: 1,
      currentValue: 0,
      unitType: 'count',
      unitLabel: lang === 'fa' ? 'جلسه' : 'session',
      startDate: s14,
      endDate: e16,
      categoryIds: ['work', 'career'],
      completedDates: [addDays(today, -5), addDays(today, -4), addDays(today, -2), addDays(today, -1)],
      streak: 2,
      status: 'active',
      isSample: true,
    },
    {
      id: 'sample_target_family',
      ownerId: uid,
      title: lang === 'fa' ? 'گفتگو و وقت باکیفیت هفتگی' : 'Weekly Quality Time',
      description: lang === 'fa' ? 'دیدار یا تماس طولانی با خانواده/دوستان' : 'Unplugged catch-up with family or close friends',
      recurrence: 'weekly',
      targetValue: 1,
      currentValue: 0,
      unitType: 'count',
      unitLabel: lang === 'fa' ? 'مرتبه' : 'check-in',
      startDate: s14,
      endDate: e16,
      categoryIds: ['relationships', 'personal'],
      completedDates: [addDays(today, -7), addDays(today, -1)],
      streak: 2,
      status: 'active',
      isSample: true,
    },
  ];

  const links: Array<Omit<EntityLink, 'createdAt'>> = [
    {
      id: 'sample_link_1',
      ownerId: uid,
      sourceType: 'kpi',
      sourceId: 'sample_kpi_savings',
      targetType: 'goal',
      targetId: 'sample_goal_finance',
      weight: 2,
      relation: 'drives',
      isSample: true,
    },
    {
      id: 'sample_link_2',
      ownerId: uid,
      sourceType: 'kpi',
      sourceId: 'sample_kpi_expense',
      targetType: 'goal',
      targetId: 'sample_goal_finance',
      weight: 1.5,
      relation: 'supports',
      isSample: true,
    },
    {
      id: 'sample_link_3',
      ownerId: uid,
      sourceType: 'kpi',
      sourceId: 'sample_kpi_study',
      targetType: 'goal',
      targetId: 'sample_goal_career',
      weight: 2,
      relation: 'drives',
      isSample: true,
    },
    {
      id: 'sample_link_4',
      ownerId: uid,
      sourceType: 'target',
      sourceId: 'sample_target_deepwork',
      targetType: 'goal',
      targetId: 'sample_goal_career',
      weight: 1.5,
      relation: 'supports',
      isSample: true,
    },
    {
      id: 'sample_link_5',
      ownerId: uid,
      sourceType: 'target',
      sourceId: 'sample_target_family',
      targetType: 'goal',
      targetId: 'sample_goal_life',
      weight: 2,
      relation: 'drives',
      isSample: true,
    },
    {
      id: 'sample_link_6',
      ownerId: uid,
      sourceType: 'kpi',
      sourceId: 'sample_kpi_expense',
      targetType: 'kpi',
      targetId: 'sample_kpi_savings',
      weight: 1,
      relation: 'supports',
      isSample: true,
    },
  ];

  return { goals, kpis, targets, links };
}
