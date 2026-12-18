import type { Language } from './types';

// Accurate Gregorian <-> Jalali (Solar Hijri) conversion (Borkowski / Kazem algorithm)
const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

function div(a: number, b: number): number {
  return Math.trunc(a / b);
}

function mod(a: number, b: number): number {
  return a - Math.trunc(a / b) * b;
}

function jalCal(jy: number) {
  const bl = BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0];
  let jump = 0;

  for (let i = 1; i < bl; i++) {
    const jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;

  return { leap, gy, march };
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number): { gy: number; gm: number; gd: number } {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function d2j(jdn: number): { jy: number; jm: number; jd: number } {
  const { gy } = d2g(jdn);
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) {
      return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    } else {
      k -= 186;
    }
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}

export function gregorianToJalali(gy: number, gm: number, gd: number) {
  return d2j(g2d(gy, gm, gd));
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

export function jalaliToGregorian(jy: number, jm: number, jd: number): { gy: number; gm: number; gd: number } {
  return d2g(j2d(jy, jm, jd));
}

export function jalaliToDateKey(jy: number, jm: number, jd: number): string {
  const { gy, gm, gd } = jalaliToGregorian(jy, jm, jd);
  return `${gy}-${String(gm).padStart(2, '0')}-${String(gd).padStart(2, '0')}`;
}

export function isJalaliLeapYear(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

export function getJalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeapYear(jy) ? 30 : 29;
}

export function getGregorianMonthLength(gy: number, gm: number): number {
  return new Date(gy, gm, 0).getDate();
}

export const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

export const GREGORIAN_MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export const GREGORIAN_MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const WEEKDAYS_FA_SHORT = ['ی', 'د', 'س', 'چ', 'پ', 'ج', 'ش'];
export const WEEKDAYS_FA_SAT_FIRST = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
export const WEEKDAYS_EN_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toLocalDigits(value: string | number, lang: Language): string {
  const str = String(value);
  if (lang !== 'fa') return str;
  return str.replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function formatNumberLocale(value: number, lang: Language, maxDecimals = 1): string {
  const formatted = new Intl.NumberFormat(lang === 'fa' ? 'fa-IR' : 'en-US', {
    maximumFractionDigits: maxDecimals,
  }).format(Number.isFinite(value) ? value : 0);
  return formatted;
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const parts = dateKey.split('-').map(Number);
  return new Date(parts[0] || 2026, (parts[1] || 1) - 1, parts[2] || 1, 12, 0, 0);
}

export function todayDateKey(): string {
  return toDateKey(new Date());
}

export function addDays(dateKey: string, deltaDays: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return toDateKey(dt);
}

export function diffDays(startKey: string, endKey: string): number {
  const a = parseDateKey(startKey).getTime();
  const b = parseDateKey(endKey).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function formatDateDisplay(dateKey: string, lang: Language, mode: 'short' | 'full' = 'short'): string {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const [gy, gm, gd] = dateKey.split('-').map(Number);
  if (lang === 'fa') {
    const { jy, jm, jd } = gregorianToJalali(gy, gm, gd);
    const mName = JALALI_MONTHS[jm - 1] || '';
    if (mode === 'full') return toLocalDigits(`${jd} ${mName} ${jy}`, 'fa');
    return toLocalDigits(`${jd} ${mName}`, 'fa');
  }
  const mName = GREGORIAN_MONTHS_SHORT[gm - 1] || '';
  if (mode === 'full') return `${mName} ${gd}, ${gy}`;
  return `${mName} ${gd}`;
}

export function buildDateStrip(centerDateKey: string, daysBefore = 4, daysAfter = 2): Array<{
  dateKey: string;
  weekday: string;
  dayNum: string;
  isToday: boolean;
}> {
  const today = todayDateKey();
  const list = [];
  for (let i = -daysBefore; i <= daysAfter; i++) {
    const key = addDays(centerDateKey, i);
    const dt = parseDateKey(key);
    const dow = dt.getDay();
    const [gy, gm, gd] = key.split('-').map(Number);
    const dayRaw = langIndependentDay(gy, gm, gd);
    list.push({
      dateKey: key,
      weekday: '', // Filled via helper below
      dayNum: '',
      dayRaw,
      dow,
      isToday: key === today,
    });
  }
  return list;
}

function langIndependentDay(gy: number, gm: number, gd: number) {
  return { gy, gm, gd, jalali: gregorianToJalali(gy, gm, gd) };
}

export function getDateStripForLang(lang: Language, daysBefore = 5, daysAfter = 1) {
  const today = todayDateKey();
  const out: Array<{ dateKey: string; weekday: string; dayNum: string; isToday: boolean }> = [];
  for (let i = -daysBefore; i <= daysAfter; i++) {
    const key = addDays(today, i);
    const dt = parseDateKey(key);
    const dow = dt.getDay();
    const [gy, gm, gd] = key.split('-').map(Number);
    if (lang === 'fa') {
      const { jd } = gregorianToJalali(gy, gm, gd);
      out.push({
        dateKey: key,
        weekday: WEEKDAYS_FA_SHORT[dow],
        dayNum: toLocalDigits(jd, 'fa'),
        isToday: key === today,
      });
    } else {
      out.push({
        dateKey: key,
        weekday: WEEKDAYS_EN_SHORT[dow],
        dayNum: String(gd),
        isToday: key === today,
      });
    }
  }
  return out;
}

export function getWeekStartKey(dateKey: string, lang: Language): string {
  const dt = parseDateKey(dateKey);
  const dow = dt.getDay(); // 0=Sun..6=Sat
  // In Persian calendar week starts on Saturday (6)
  const offset = lang === 'fa' ? (dow === 6 ? 0 : dow + 1) : dow;
  return addDays(dateKey, -offset);
}
