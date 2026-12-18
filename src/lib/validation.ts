// Verbatim constants aligned with firebase-blueprint.json & firestore.rules
export const VALIDATION = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  colorPattern: /^#[0-9a-fA-F]{6}$/,
  maxId: 128,
  maxTitle: 120,
  maxGoalDesc: 500,
  maxDesc: 400,
  maxNote: 240,
  maxCatName: 60,
  maxIconName: 32,
  maxUnitLabel: 24,
  maxCurrency: 16,
  maxCategoriesPerItem: 10,
  maxCompletedDates: 60,
  maxSnapshots: 30,
  maxWeight: 10,
  minWeight: 0.1,
} as const;

export function sanitizeId(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleaned.slice(0, VALIDATION.maxId) || 'item_' + Date.now().toString(36);
}

export function clampStr(val: string, max: number): string {
  return val.trim().slice(0, max);
}

export function isValidDateKey(val: string): boolean {
  return VALIDATION.datePattern.test(val);
}

export function clampNumber(val: number, fallback = 0): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.max(-1_000_000_000_000, Math.min(1_000_000_000_000, val));
}

export function generateDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.slice(0, VALIDATION.maxId);
}
