import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, RefreshCw, Sparkles, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { usePreferences } from '../../hooks/usePreferences';
import { APP_VERSION, CHANGELOG, SEEN_VERSION_KEY } from '../../lib/changelog';
import { toLocalDigits } from '../../lib/calendar';

export async function triggerSwUpdateCheck(): Promise<'update-found' | 'up-to-date' | 'unsupported'> {
  if (!('serviceWorker' in navigator)) return 'unsupported';
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return 'unsupported';
    const scriptUrl = reg.active?.scriptURL || reg.waiting?.scriptURL || '/sw.js';
    try {
      await fetch(scriptUrl, {
        cache: 'no-store',
        headers: { cache: 'no-store', 'cache-control': 'no-cache' },
      });
    } catch {
      // Offline or blocked — still attempt update check below
    }
    await reg.update();
    if (reg.waiting || reg.installing) return 'update-found';
    return 'up-to-date';
  } catch {
    return 'unsupported';
  }
}

export const PWAUpdatePrompt: React.FC = () => {
  const { t, dir } = usePreferences();
  const [updating, setUpdating] = useState(false);
  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);
  const swUrlRef = useRef<string>('/sw.js');

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(swUrl, r) {
      if (!r) return;
      swRegRef.current = r;
      swUrlRef.current = swUrl;

      const checkNoStore = async () => {
        if (r.installing) return;
        if ('connection' in navigator && !navigator.onLine) return;
        try {
          const resp = await fetch(swUrl, {
            cache: 'no-store',
            headers: {
              cache: 'no-store',
              'cache-control': 'no-cache',
            },
          });
          if (resp?.status === 200) {
            await r.update();
          }
        } catch {
          // ignore transient offline errors
        }
      };

      // Check shortly after boot, then every 10 minutes
      window.setTimeout(() => {
        void checkNoStore();
      }, 3000);
      window.setInterval(() => {
        void checkNoStore();
      }, 10 * 60 * 1000);

      // If an updated worker is already waiting when opening the app, surface prompt right away
      if (r.waiting) {
        setNeedRefresh(true);
      }
    },
    onRegisterError(err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('redirect')) return;
      console.warn('SW registration skipped:', msg);
    },
  });

  useEffect(() => {
    const onActive = () => {
      if (document.visibilityState !== 'visible') return;
      const r = swRegRef.current;
      if (!r) return;
      if (r.waiting) {
        setNeedRefresh(true);
        return;
      }
      void fetch(swUrlRef.current, {
        cache: 'no-store',
        headers: { cache: 'no-store', 'cache-control': 'no-cache' },
      })
        .then((resp) => {
          if (resp?.status === 200) return r.update();
          return undefined;
        })
        .catch(() => undefined);
    };

    window.addEventListener('focus', onActive);
    document.addEventListener('visibilitychange', onActive);
    return () => {
      window.removeEventListener('focus', onActive);
      document.removeEventListener('visibilitychange', onActive);
    };
  }, [setNeedRefresh]);

  const handleApplyUpdate = async () => {
    setUpdating(true);
    const reloadTimer = window.setTimeout(() => {
      window.location.reload();
    }, 1500);
    try {
      await updateServiceWorker(true);
    } catch {
      window.clearTimeout(reloadTimer);
      window.location.reload();
    }
  };

  return (
    <AnimatePresence>
      {needRefresh && (
        <div
          dir={dir}
          className="fixed top-4 inset-x-4 z-[90] flex justify-center pointer-events-none"
        >
          <motion.div
            initial={{ y: -24, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -24, opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            role="alert"
            className="pointer-events-auto flex items-center gap-3 rounded-full glass-pill px-4 py-2.5 shadow-2xl w-full max-w-md"
          >
            <div className="h-8 w-8 rounded-full bg-accent-soft text-accent flex items-center justify-center shrink-0">
              <RefreshCw className={`h-4 w-4 ${updating ? 'animate-spin' : ''}`} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-ink truncate">{t.updateReadyTitle}</div>
              <div className="text-[11px] text-ink-secondary truncate">{t.updateReadyDesc}</div>
            </div>
            <button
              type="button"
              disabled={updating}
              onClick={() => void handleApplyUpdate()}
              className="min-h-[36px] px-4 rounded-full bg-accent text-on-accent text-xs font-semibold hover:bg-accent-hover disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {updating ? t.updatingLabel : t.applyUpdate}
            </button>
            <button
              type="button"
              onClick={() => setNeedRefresh(false)}
              aria-label={t.close}
              className="h-7 w-7 rounded-full inline-flex items-center justify-center text-ink-muted hover:bg-elevated shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

interface ChangelogModalProps {
  forceOpen?: boolean;
  onCloseForce?: () => void;
}

export const ChangelogModal: React.FC<ChangelogModalProps> = ({ forceOpen = false, onCloseForce }) => {
  const { t, lang, dir } = usePreferences();
  const [autoOpen, setAutoOpen] = useState(false);

  useEffect(() => {
    try {
      const seen = localStorage.getItem(SEEN_VERSION_KEY);
      if (seen !== APP_VERSION) {
        setAutoOpen(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const open = forceOpen || autoOpen;
  const latest = CHANGELOG[0];

  const handleClose = () => {
    try {
      localStorage.setItem(SEEN_VERSION_KEY, APP_VERSION);
    } catch {
      // ignore storage errors
    }
    setAutoOpen(false);
    if (onCloseForce) onCloseForce();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-sm"
          />
          <motion.div
            dir={dir}
            initial={{ scale: 0.94, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label={t.changelogTitle}
            className="relative z-10 w-full max-w-md rounded-[32px] surface-card p-6 shadow-2xl space-y-5 max-h-[85dvh] flex flex-col"
          >
            <div className="flex items-start justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-[18px] bg-accent-soft text-accent flex items-center justify-center shrink-0">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-ink">{t.changelogTitle}</h2>
                  <p className="text-xs text-ink-muted tabular-nums">
                    {t.versionLabel} {toLocalDigits(latest.version, lang)} ·{' '}
                    {lang === 'fa' ? latest.dateFa : latest.dateEn}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label={t.close}
                className="h-9 w-9 rounded-full inline-flex items-center justify-center text-ink-muted hover:bg-elevated"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-5 pe-1">
              {CHANGELOG.map((entry, idx) => (
                <div key={entry.version} className={idx > 0 ? 'pt-4 border-t border-line' : ''}>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-sm font-semibold text-ink">
                      {lang === 'fa' ? entry.titleFa : entry.titleEn}
                    </span>
                    <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-elevated text-ink-secondary tabular-nums shrink-0">
                      v{toLocalDigits(entry.version, lang)}
                    </span>
                  </div>
                  <ul className="space-y-2">
                    {(lang === 'fa' ? entry.itemsFa : entry.itemsEn).map((line, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-xs text-ink-secondary leading-relaxed">
                        <span className="mt-0.5 h-4 w-4 rounded-full bg-accent-soft text-accent flex items-center justify-center shrink-0">
                          <Check className="h-2.5 w-2.5" />
                        </span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="min-h-[46px] w-full rounded-full bg-accent text-on-accent text-sm font-semibold hover:bg-accent-hover transition-colors shrink-0"
            >
              {t.gotIt}
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
