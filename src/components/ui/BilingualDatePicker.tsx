import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { usePreferences } from '../../hooks/usePreferences';
import {
  addDays,
  formatDateDisplay,
  getGregorianMonthLength,
  getJalaliMonthLength,
  GREGORIAN_MONTHS_FULL,
  gregorianToJalali,
  JALALI_MONTHS,
  jalaliToDateKey,
  parseDateKey,
  todayDateKey,
  toLocalDigits,
  WEEKDAYS_EN_SHORT,
  WEEKDAYS_FA_SAT_FIRST,
} from '../../lib/calendar';

interface BilingualDatePickerProps {
  value: string; // canonical YYYY-MM-DD
  onChange: (dateKey: string) => void;
  label?: string;
}

export const BilingualDatePicker: React.FC<BilingualDatePickerProps> = ({
  value,
  onChange,
  label,
}) => {
  const { lang, dir, t } = usePreferences();
  const [open, setOpen] = useState(false);

  const safeValue = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayDateKey();
  const [gy0, gm0, gd0] = safeValue.split('-').map(Number);
  const initialJalali = gregorianToJalali(gy0, gm0, gd0);

  const [viewYear, setViewYear] = useState(lang === 'fa' ? initialJalali.jy : gy0);
  const [viewMonth, setViewMonth] = useState(lang === 'fa' ? initialJalali.jm : gm0);

  const openPicker = () => {
    const [y, m, d] = safeValue.split('-').map(Number);
    if (lang === 'fa') {
      const j = gregorianToJalali(y, m, d);
      setViewYear(j.jy);
      setViewMonth(j.jm);
    } else {
      setViewYear(y);
      setViewMonth(m);
    }
    setOpen(true);
  };

  const today = todayDateKey();

  const shiftMonth = (delta: number) => {
    let nextM = viewMonth + delta;
    let nextY = viewYear;
    if (nextM > 12) {
      nextM = 1;
      nextY += 1;
    } else if (nextM < 1) {
      nextM = 12;
      nextY -= 1;
    }
    setViewYear(nextY);
    setViewMonth(nextM);
  };

  const cells = useMemo(() => {
    if (lang === 'fa') {
      const monthLen = getJalaliMonthLength(viewYear, viewMonth);
      const firstKey = jalaliToDateKey(viewYear, viewMonth, 1);
      const firstDow = parseDateKey(firstKey).getDay(); // 0=Sun..6=Sat
      const leadingBlanks = firstDow === 6 ? 0 : firstDow + 1; // Saturday first
      const out: Array<{ key: string | null; label: string }> = [];
      for (let i = 0; i < leadingBlanks; i++) out.push({ key: null, label: '' });
      for (let d = 1; d <= monthLen; d++) {
        out.push({ key: jalaliToDateKey(viewYear, viewMonth, d), label: toLocalDigits(d, 'fa') });
      }
      return out;
    } else {
      const monthLen = getGregorianMonthLength(viewYear, viewMonth);
      const firstKey = `${viewYear}-${String(viewMonth).padStart(2, '0')}-01`;
      const leadingBlanks = parseDateKey(firstKey).getDay(); // Sunday first
      const out: Array<{ key: string | null; label: string }> = [];
      for (let i = 0; i < leadingBlanks; i++) out.push({ key: null, label: '' });
      for (let d = 1; d <= monthLen; d++) {
        out.push({
          key: `${viewYear}-${String(viewMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
          label: String(d),
        });
      }
      return out;
    }
  }, [lang, viewYear, viewMonth]);

  const monthHeading =
    lang === 'fa'
      ? `${JALALI_MONTHS[viewMonth - 1]} ${toLocalDigits(viewYear, 'fa')}`
      : `${GREGORIAN_MONTHS_FULL[viewMonth - 1]} ${viewYear}`;

  const weekdays = lang === 'fa' ? WEEKDAYS_FA_SAT_FIRST : WEEKDAYS_EN_SHORT;

  const presets = [
    { label: lang === 'fa' ? 'امروز' : 'Today', key: today },
    { label: lang === 'fa' ? '+۷ روز' : '+7d', key: addDays(today, 7) },
    { label: lang === 'fa' ? '+۳۰ روز' : '+30d', key: addDays(today, 30) },
    { label: lang === 'fa' ? '+۹۰ روز' : '+90d', key: addDays(today, 90) },
  ];

  const handleSelect = (dk: string) => {
    onChange(dk);
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={openPicker}
        className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm text-ink hover:bg-elevated/50 focus:outline-none focus:ring-2 focus:ring-accent flex items-center justify-between gap-2 transition-colors"
      >
        <span className="tabular-nums truncate">{formatDateDisplay(safeValue, lang, 'full')}</span>
        <Calendar className="h-4 w-4 text-ink-muted shrink-0" />
      </button>

      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              dir={dir}
              className="relative z-10 w-full max-w-xs rounded-3xl surface-card p-4 shadow-2xl space-y-3"
              role="dialog"
              aria-modal="true"
              aria-label={label || t.dateLabel}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted truncate">
                  {label || t.dateLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-ink-muted hover:bg-elevated"
                  aria-label={t.close}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="h-9 w-9 rounded-xl border border-line bg-surface inline-flex items-center justify-center text-ink hover:bg-elevated"
                  aria-label="Previous month"
                >
                  {dir === 'rtl' ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                </button>
                <div className="text-sm font-semibold text-ink tabular-nums">{monthHeading}</div>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="h-9 w-9 rounded-xl border border-line bg-surface inline-flex items-center justify-center text-ink hover:bg-elevated"
                  aria-label="Next month"
                >
                  {dir === 'rtl' ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center">
                {weekdays.map((w) => (
                  <div key={w} className="text-[11px] font-medium text-ink-muted py-1">
                    {w}
                  </div>
                ))}
                {cells.map((c, idx) =>
                  c.key ? (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => handleSelect(c.key!)}
                      className={`h-9 w-full rounded-xl text-xs font-semibold tabular-nums transition-colors ${
                        c.key === safeValue
                          ? 'bg-accent text-on-accent shadow-xs'
                          : c.key === today
                            ? 'bg-accent-soft text-accent'
                            : 'text-ink hover:bg-elevated'
                      }`}
                    >
                      {c.label}
                    </button>
                  ) : (
                    <div key={`blank-${idx}`} className="h-9" />
                  )
                )}
              </div>

              <div className="pt-2 border-t border-line flex items-center gap-1.5 flex-wrap">
                {presets.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => handleSelect(p.key)}
                    className="flex-1 min-w-[60px] h-8 rounded-lg bg-elevated text-[11px] font-medium text-ink-secondary hover:text-ink transition-colors whitespace-nowrap"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
