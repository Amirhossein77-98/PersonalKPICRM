export type Language = 'fa' | 'en';
export type ThemeMode = 'light' | 'dark';
export type HorizonType = 'weekly' | 'monthly' | 'quarterly' | 'yearly' | 'custom';
export type RecurrenceType = 'once' | 'daily' | 'weekly' | 'monthly';
export type KpiCadence = 'daily' | 'weekly' | 'monthly' | 'quarterly';
export type UnitType = 'number' | 'percent' | 'currency' | 'time' | 'custom';
export type TargetUnitType = 'count' | 'percent' | 'currency' | 'time' | 'custom';
export type KpiDirection = 'increase' | 'decrease';
export type EntityKind = 'goal' | 'target' | 'kpi';
export type EntityStatus = 'active' | 'completed' | 'archived';
export type LinkRelation = 'drives' | 'supports' | 'tracks';
export type PacingStatus = 'ahead' | 'ontrack' | 'attention' | 'behind' | 'completed';

export interface SnapshotPoint {
  dateKey: string; // YYYY-MM-DD
  value: number;
}

export interface UserProfile {
  ownerId: string;
  lang: Language;
  theme: ThemeMode;
  defaultCurrency: string;
  seededSample: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  ownerId: string;
  nameFa: string;
  nameEn: string;
  color: string;
  icon: string;
  sortOrder: number;
  isDefault?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Goal {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  horizon: HorizonType;
  startDate: string;
  endDate: string;
  categoryIds: string[];
  manualProgress: number;
  progressMode: 'auto' | 'manual';
  status: EntityStatus;
  isSample: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TargetItem {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  recurrence: RecurrenceType;
  targetValue: number;
  currentValue: number;
  unitType: TargetUnitType;
  unitLabel: string;
  startDate: string;
  endDate: string;
  categoryIds: string[];
  completedDates: string[];
  streak: number;
  status: EntityStatus;
  isSample: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface KPI {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  unitType: UnitType;
  unitLabel: string;
  direction: KpiDirection;
  startValue: number;
  currentValue: number;
  targetValue: number;
  startDate: string;
  endDate: string;
  cadence: KpiCadence;
  categoryIds: string[];
  recentSnapshots: SnapshotPoint[];
  status: EntityStatus;
  isSample: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CheckIn {
  id: string;
  ownerId: string;
  entityType: 'kpi' | 'target';
  entityId: string;
  value: number;
  delta: number;
  dateKey: string;
  note: string;
  createdAt?: unknown;
}

export interface EntityLink {
  id: string;
  ownerId: string;
  sourceType: EntityKind;
  sourceId: string;
  targetType: EntityKind;
  targetId: string;
  weight: number;
  relation: LinkRelation;
  isSample: boolean;
  createdAt?: unknown;
}

export type TaskKind = 'check' | 'progress';
export type TaskDifficulty = 'easy' | 'medium' | 'hard';

export interface Sprint {
  id: string;
  ownerId: string;
  goalId: string;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  order: number;
  status: EntityStatus;
  isSample: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TaskItem {
  id: string;
  ownerId: string;
  goalId: string;
  sprintId: string;
  seriesId?: string;
  title: string;
  note: string;
  kind: TaskKind;
  targetValue: number;
  currentValue: number;
  unitLabel: string;
  difficulty: TaskDifficulty;
  xp: number;
  dueDate: string;
  completed: boolean;
  completedDate: string; // '' if not completed, YYYY-MM-DD when completed
  status: EntityStatus;
  isSample: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ListDensity = 'comfortable' | 'compact';
export type AppTab = 'today' | 'goals' | 'analytics' | 'settings';
