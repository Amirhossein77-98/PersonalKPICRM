import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Compass, Globe, Moon, Smartphone, Sun, TrendingUp } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { usePreferences } from '../../hooks/usePreferences';
import { revealTheme } from '../../lib/amMotion';
import { toLocalDigits } from '../../lib/calendar';
import { APP_VERSION } from '../../lib/changelog';
import { PWAInstallButton } from '../pwa/PWAControls';
import { BrandMark } from '../ui/Primitives';

const HERO_IMG = '/src/assets/images/madar_signin_hero_1797611996947.jpg';

export const SignInView: React.FC = () => {
  const { signInWithGoogle, signingIn, authError } = useAuth();
  const { t, lang, dir, theme, toggleLang, toggleTheme } = usePreferences();
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div dir={dir} className="min-h-dvh flex flex-col">
      {/* Clean Top Bar */}
      <header className="h-[68px] px-5 sm:px-8 flex items-center justify-between gap-4 glass-chrome">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <BrandMark size={34} />
          <span className="text-[22px] font-black tracking-tight text-ink">{t.brand}</span>
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-accent-soft text-accent tabular-nums">
            v{toLocalDigits(APP_VERSION, lang)}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton variant="compact" />
          <button
            type="button"
            onClick={toggleLang}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 rounded-full border border-line bg-surface/60 text-xs font-medium text-ink-secondary hover:bg-elevated transition-colors whitespace-nowrap"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{lang === 'fa' ? 'English' : 'فارسی'}</span>
          </button>
          <button
            type="button"
            aria-pressed={theme === 'dark'}
            onClick={(e) => {
              const nextDark = theme !== 'dark';
              revealTheme(e.currentTarget, () => {
                document.documentElement.classList.toggle('dark', nextDark);
                toggleTheme();
              }, nextDark);
            }}
            className="am-press min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-full border border-line bg-surface/60 text-ink-secondary hover:bg-elevated"
            aria-label={t.themeLabel}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Hero Split */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-8 lg:py-14 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-center"
          >
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-ink leading-[1.2] text-balance">
              {t.signInTitle}
            </h1>
            <p className="mt-4 text-base text-ink-secondary leading-relaxed max-w-xl">
              {t.signInSubtitle}
            </p>

            <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-3">
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={signingIn}
                className="am-press min-h-[52px] px-8 rounded-full bg-accent text-on-accent text-sm font-bold hover:bg-accent-hover disabled:opacity-60 inline-flex items-center justify-center gap-2.5 shadow-md whitespace-nowrap"
              >
                <svg className="h-4.5 w-4.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                <span>{signingIn ? t.signingIn : t.signInGoogle}</span>
              </button>
            </div>

            {authError && (
              <p className="mt-3 text-xs text-rose-600 dark:text-rose-400 break-words">
                {authError}
              </p>
            )}

            <div className="mt-10 pt-6 border-t border-line grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div>
                <Compass className="h-4 w-4 text-accent mb-2" />
                <div className="text-sm font-semibold text-ink">{t.feature1Title}</div>
                <p className="mt-1 text-xs text-ink-secondary leading-relaxed">{t.feature1Desc}</p>
              </div>
              <div>
                <TrendingUp className="h-4 w-4 text-accent mb-2" />
                <div className="text-sm font-semibold text-ink">{t.feature2Title}</div>
                <p className="mt-1 text-xs text-ink-secondary leading-relaxed">{t.feature2Desc}</p>
              </div>
              <div>
                <Smartphone className="h-4 w-4 text-accent mb-2" />
                <div className="text-sm font-semibold text-ink">{t.feature3Title}</div>
                <p className="mt-1 text-xs text-ink-secondary leading-relaxed">{t.feature3Desc}</p>
              </div>
            </div>
          </motion.div>

          {/* Visual Anchor */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.2, 0.85, 0.22, 1] }}
            className="lg:col-span-6 relative rounded-[32px] overflow-hidden am-orbit-hero min-h-[260px] lg:min-h-[460px]"
          >
            {!imgFailed ? (
              <img
                src={HERO_IMG}
                alt={t.brand}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover opacity-85 mix-blend-luminosity hover:opacity-100 hover:mix-blend-normal transition-all duration-500"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <BrandMark size={96} />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#08152e]/90 via-[#0e254f]/25 to-transparent" />
            <div className="absolute bottom-6 inset-x-6 text-white">
              <div className="text-xs font-semibold text-[#ffd2a8]">{t.brand}</div>
              <div className="mt-1 text-xl font-extrabold">{t.brandSub}</div>
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  );
};
