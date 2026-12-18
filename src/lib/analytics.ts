import { addDays, diffDays, formatDateDisplay, formatNumberLocale, todayDateKey } from './calendar';
import type { EntityLink, Goal, KPI, Language, PacingStatus, TargetItem, UnitType } from './types';

export interface PacingResult {
  actualPct: number;
  expectedPct: number;
  gapPct: number;
  expectedValue: number;
  daysTotal: number;
  daysElapsed: number;
  daysLeft: number;
  status: PacingStatus;
}

export function clampPct(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, Math.round(val * 10) / 10));
}

export function computeTimeProgress(startDate: string, endDate: string, refDate = todayDateKey()) {
  const daysTotal = Math.max(1, diffDays(startDate, endDate));
  const rawElapsed = diffDays(startDate, refDate);
  const daysElapsed = Math.max(0, Math.min(daysTotal, rawElapsed));
  const daysLeft = diffDays(refDate, endDate);
  const expectedPct = clampPct((daysElapsed / daysTotal) * 100);
  return { daysTotal, daysElapsed, daysLeft, expectedPct };
}

export function classifyPacing(actualPct: number, expectedPct: number, isCompleted: boolean): PacingStatus {
  if (isCompleted || actualPct >= 100) return 'completed';
  const gap = actualPct - expectedPct;
  if (gap >= 5) return 'ahead';
  if (gap >= -5) return 'ontrack';
  if (gap >= -15) return 'attention';
  return 'behind';
}

export function computeKpiPacing(kpi: KPI, refDate = todayDateKey()): PacingResult {
  const { daysTotal, daysElapsed, daysLeft, expectedPct } = computeTimeProgress(
    kpi.startDate,
    kpi.endDate,
    refDate
  );
  const span = kpi.targetValue - kpi.startValue;
  let actualPct = 0;
  if (Math.abs(span) > 1e-9) {
    actualPct = clampPct(((kpi.currentValue - kpi.startValue) / span) * 100);
  }
  const expectedValue =
    Math.round((kpi.startValue + (span * expectedPct) / 100) * 100) / 100;
  const gapPct = Math.round((actualPct - expectedPct) * 10) / 10;
  const status = classifyPacing(actualPct, expectedPct, kpi.status === 'completed');
  return { actualPct, expectedPct, gapPct, expectedValue, daysTotal, daysElapsed, daysLeft, status };
}

export function computeTargetProgress(target: TargetItem, refDate = todayDateKey()): PacingResult {
  const { daysTotal, daysElapsed, daysLeft, expectedPct } = computeTimeProgress(
    target.startDate,
    target.endDate,
    refDate
  );
  let actualPct = 0;
  if (target.recurrence === 'once') {
    actualPct = target.targetValue > 0 ? clampPct((target.currentValue / target.targetValue) * 100) : 0;
  } else {
    const doneCount = target.completedDates.length;
    const expectedOccurrences =
      target.recurrence === 'daily'
        ? Math.max(1, daysElapsed || 1)
        : target.recurrence === 'weekly'
          ? Math.max(1, Math.ceil((daysElapsed || 1) / 7))
          : Math.max(1, Math.ceil((daysElapsed || 1) / 30));
    actualPct = clampPct((doneCount / expectedOccurrences) * 100);
  }
  const gapPct = Math.round((actualPct - expectedPct) * 10) / 10;
  const status = classifyPacing(
    actualPct,
    target.recurrence === 'once' ? expectedPct : Math.min(actualPct, 100),
    target.status === 'completed'
  );
  return {
    actualPct,
    expectedPct: target.recurrence === 'once' ? expectedPct : 100,
    gapPct: target.recurrence === 'once' ? gapPct : Math.round((actualPct - 100) * 10) / 10,
    expectedValue: target.targetValue,
    daysTotal,
    daysElapsed,
    daysLeft,
    status: target.recurrence === 'once' ? status : actualPct >= 90 ? 'ahead' : actualPct >= 70 ? 'ontrack' : actualPct >= 45 ? 'attention' : 'behind',
  };
}

export function computeGoalProgress(
  goal: Goal,
  kpis: KPI[],
  targets: TargetItem[],
  links: EntityLink[],
  refDate = todayDateKey()
): PacingResult {
  const { daysTotal, daysElapsed, daysLeft, expectedPct } = computeTimeProgress(
    goal.startDate,
    goal.endDate,
    refDate
  );

  let actualPct = clampPct(goal.manualProgress);

  if (goal.progressMode === 'auto') {
    const connected = links.filter(
      (l) =>
        (l.targetType === 'goal' && l.targetId === goal.id) ||
        (l.sourceType === 'goal' && l.sourceId === goal.id)
    );
    let weightedSum = 0;
    let totalWeight = 0;
    for (const link of connected) {
      const otherType = link.sourceType === 'goal' && link.sourceId === goal.id ? link.targetType : link.sourceType;
      const otherId = link.sourceType === 'goal' && link.sourceId === goal.id ? link.targetId : link.sourceId;
      let itemPct: number | null = null;
      if (otherType === 'kpi') {
        const k = kpis.find((item) => item.id === otherId);
        if (k) itemPct = computeKpiPacing(k, refDate).actualPct;
      } else if (otherType === 'target') {
        const t = targets.find((item) => item.id === otherId);
        if (t) itemPct = computeTargetProgress(t, refDate).actualPct;
      }
      if (itemPct !== null) {
        const w = Math.max(0.1, link.weight || 1);
        weightedSum += itemPct * w;
        totalWeight += w;
      }
    }
    if (totalWeight > 0) {
      actualPct = clampPct(weightedSum / totalWeight);
    }
  }

  const gapPct = Math.round((actualPct - expectedPct) * 10) / 10;
  const status = classifyPacing(actualPct, expectedPct, goal.status === 'completed');
  return {
    actualPct,
    expectedPct,
    gapPct,
    expectedValue: expectedPct,
    daysTotal,
    daysElapsed,
    daysLeft,
    status,
  };
}

export function buildPacingSeries(
  kpi: KPI,
  lang: Language,
  pointsCount = 10
): Array<{
  dateKey: string;
  label: string;
  ideal: number;
  actual: number | null;
}> {
  const totalDays = Math.max(1, diffDays(kpi.startDate, kpi.endDate));
  const today = todayDateKey();
  const sortedSnaps = [...(kpi.recentSnapshots || [])].sort((a, b) =>
    a.dateKey.localeCompare(b.dateKey)
  );
  if (sortedSnaps.length === 0) {
    sortedSnaps.push({ dateKey: kpi.startDate, value: kpi.startValue });
    if (today >= kpi.startDate) {
      sortedSnaps.push({ dateKey: today <= kpi.endDate ? today : kpi.endDate, value: kpi.currentValue });
    }
  } else {
    if (sortedSnaps[0].dateKey > kpi.startDate) {
      sortedSnaps.unshift({ dateKey: kpi.startDate, value: kpi.startValue });
    }
    const last = sortedSnaps[sortedSnaps.length - 1];
    const currentDate = today <= kpi.endDate ? today : kpi.endDate;
    if (last.dateKey < currentDate) {
      sortedSnaps.push({ dateKey: currentDate, value: kpi.currentValue });
    } else if (last.dateKey === currentDate) {
      last.value = kpi.currentValue;
    }
  }

  const step = totalDays / Math.max(1, pointsCount - 1);
  const series: Array<{ dateKey: string; label: string; ideal: number; actual: number | null }> = [];
  const span = kpi.targetValue - kpi.startValue;

  for (let i = 0; i < pointsCount; i++) {
    const dk = i === pointsCount - 1 ? kpi.endDate : addDays(kpi.startDate, Math.round(step * i));
    const elapsed = Math.max(0, Math.min(totalDays, diffDays(kpi.startDate, dk)));
    const ideal = Math.round((kpi.startValue + (span * elapsed) / totalDays) * 100) / 100;

    let actual: number | null = null;
    if (dk <= today || i === 0) {
      // Find latest snapshot on or before dk
      let latest = sortedSnaps[0].value;
      for (const s of sortedSnaps) {
        if (s.dateKey <= dk) latest = s.value;
      }
      actual = Math.round(latest * 100) / 100;
    }

    series.push({
      dateKey: dk,
      label: formatDateDisplay(dk, lang, 'short'),
      ideal,
      actual,
    });
  }

  // Ensure today's actual value is represented cleanly on the nearest past point
  const lastPastIdx = series.reduce((acc, p, idx) => (p.actual !== null ? idx : acc), -1);
  if (lastPastIdx >= 0) {
    series[lastPastIdx].actual = kpi.currentValue;
  }

  return series;
}

export function formatUnitValue(
  value: number,
  unitType: UnitType | 'count',
  unitLabel: string,
  lang: Language
): string {
  const num = formatNumberLocale(value, lang, unitType === 'percent' ? 1 : 2);
  if (unitType === 'percent') return `${num}%`;
  const cleanLabel = unitLabel.trim();
  if (unitType === 'currency') {
    const label = cleanLabel || (lang === 'fa' ? 'تومان' : 'USD');
    return label === '$' || label === '€' ? `${label}${num}` : `${num} ${label}`;
  }
  if (unitType === 'time') {
    const label = cleanLabel || (lang === 'fa' ? 'ساعت' : 'hrs');
    return `${num} ${label}`;
  }
  return cleanLabel ? `${num} ${cleanLabel}` : num;
}

export function calculateStreak(completedDates: string[], recurrence: 'once' | 'daily' | 'weekly' | 'monthly'): number {
  if (recurrence === 'once' || completedDates.length === 0) return completedDates.length > 0 ? 1 : 0;
  const set = new Set(completedDates);
  const today = todayDateKey();
  if (recurrence === 'daily') {
    let cursor = set.has(today) ? today : addDays(today, -1);
    let streak = 0;
    while (set.has(cursor) && streak < 365) {
      streak++;
      cursor = addDays(cursor, -1);
    }
    return streak;
  }
  if (recurrence === 'weekly') {
    // Count consecutive 7-day windows ending today or previous week containing at least 1 completion
    let streak = 0;
    for (let w = 0; w < 52; w++) {
      const start = addDays(today, -(w * 7 + 6));
      const end = addDays(today, -(w * 7));
      const hit = completedDates.some((d) => d >= start && d <= end);
      if (hit) streak++;
      else if (w > 0) break;
    }
    return streak;
  }
  return completedDates.length;
}

export function getPacingColor(status: PacingStatus): string {
  switch (status) {
    case 'ahead':
    case 'completed':
      return '#10B981';
    case 'ontrack':
      return '#0EA5E9';
    case 'attention':
      return '#F59E0B';
    case 'behind':
      return '#EF4444';
  }
}
