import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarCheck2,
  Compass,
  Globe,
  Moon,
  Plus,
  Settings,
  Sun,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { usePreferences } from '../../hooks/usePreferences';
import { hapticTick, SPRING_BOUNCE, SPRING_SNAPPY } from '../../lib/amMotion';
import type { AppTab } from '../../lib/types';
import { OfflineIndicator, PWAInstallButton } from '../pwa/PWAControls';
import { BrandMark } from '../ui/Primitives';

interface AppShellProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onQuickAdd: () => void;
  onToggleTheme: (triggerEl?: HTMLElement | null) => void;
  onToggleLang: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  onQuickAdd,
  onToggleTheme,
  onToggleLang,
  children,
}) => {
  const { user } = useAuth();
  const { t, lang, theme, dir } = usePreferences();

  const navItems: Array<{ id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'today', label: t.navToday, icon: CalendarCheck2 },
    { id: 'goals', label: t.navGoals, icon: Compass },
    { id: 'analytics', label: t.navProgress, icon: Trophy },
    { id: 'settings', label: t.navSettings, icon: Settings },
  ];

  const mobileLeft = navItems.slice(0, 2);
  const mobileRight = navItems.slice(2, 4);

  const initials = (() => {
    const raw = (user?.displayName || user?.email || 'M').trim();
    const parts = raw.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return raw.slice(0, 2).toUpperCase();
  })();

  return (
    <div dir={dir} className="min-h-dvh flex flex-col">
      {/* AMDesignPro Airy Single-Row Top Header (Desktop + Compact Mobile) */}
      <header className="sticky top-0 z-30 glass-chrome">
        <div className="mx-auto w-full max-w-[1300px] px-4 sm:px-6 lg:px-8 h-[60px] lg:h-[78px] flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Interactive Brand Orbit Mark + Wordmark */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => {
              hapticTick(6);
              onSelectTab('today');
            }}
            className="group flex items-center gap-2.5 shrink-0 whitespace-nowrap rounded-full py-1 pe-2"
            aria-label={t.brand}
          >
            <motion.span
              whileHover={{ rotate: 24, scale: 1.08 }}
              transition={SPRING_BOUNCE}
              className="inline-flex"
            >
              <BrandMark size={34} />
            </motion.span>
            <span className="text-[22px] lg:text-[26px] font-black tracking-tight text-ink leading-none group-hover:text-accent transition-colors">
              {t.brand}
            </span>
          </motion.button>

          {/* Zone 2: Desktop Centered Gliding Pill Nav */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-1 p-1.5 rounded-full bg-elevated/85 border border-line"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    hapticTick(6);
                    onSelectTab(item.id);
                  }}
                  className={`am-press relative min-h-[44px] px-5 rounded-full inline-flex items-center gap-2 text-sm whitespace-nowrap shrink-0 ${
                    active
                      ? 'font-bold text-accent'
                      : 'font-semibold text-ink-secondary hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="topNavGlide"
                      className="absolute inset-0 rounded-full bg-surface border border-line shadow-sm"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                  <motion.span
                    animate={{ scale: active ? [1, 1.2, 1] : 1 }}
                    transition={SPRING_BOUNCE}
                    className="relative z-10 inline-flex"
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                  </motion.span>
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Tools & Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton variant="compact" />
            </div>
            <button
              type="button"
              onClick={onToggleLang}
              className="am-press min-h-[40px] lg:min-h-[44px] min-w-[40px] lg:min-w-[44px] px-3 inline-flex items-center justify-center gap-1.5 rounded-full border border-line bg-surface text-xs font-bold text-ink-secondary hover:bg-accent-soft hover:text-accent whitespace-nowrap"
              aria-label={t.languageLabel}
              title={t.languageLabel}
            >
              <Globe className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{lang === 'fa' ? 'EN' : 'فا'}</span>
            </button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.9 }}
              onClick={(e) => {
                hapticTick(10);
                onToggleTheme(e.currentTarget);
              }}
              aria-pressed={theme === 'dark'}
              className="min-h-[40px] lg:min-h-[44px] min-w-[40px] lg:min-w-[44px] inline-flex items-center justify-center rounded-full border border-line bg-surface text-ink-secondary hover:bg-accent-soft hover:text-accent overflow-hidden transition-colors"
              aria-label={t.themeLabel}
              title={t.themeLabel}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={theme}
                  initial={{ rotate: -80, scale: 0.5, opacity: 0 }}
                  animate={{ rotate: 0, scale: 1, opacity: 1 }}
                  exit={{ rotate: 80, scale: 0.5, opacity: 0 }}
                  transition={{ duration: 0.22, ease: [0.2, 0.85, 0.22, 1] }}
                  className="inline-flex"
                >
                  {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
                </motion.span>
              </AnimatePresence>
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.04, y: -1 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => {
                hapticTick(10);
                onQuickAdd();
              }}
              className="hidden lg:inline-flex am-cta-gleam min-h-[44px] items-center gap-1.5 px-5 rounded-full bg-accent text-on-accent text-sm font-bold hover:bg-accent-hover shadow-sm whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>{t.quickAdd}</span>
            </motion.button>
            <button
              type="button"
              onClick={() => onSelectTab('settings')}
              aria-label={t.navSettings}
              title={user?.displayName || user?.email || t.navSettings}
              className="hidden sm:grid am-press h-[42px] w-[42px] rounded-full place-items-center text-xs font-extrabold shrink-0 select-none"
              style={{
                background: 'linear-gradient(135deg, #ffd6c0, #fda77c)',
                color: '#5a2f12',
              }}
            >
              {initials}
            </button>
          </div>
        </div>
      </header>

      {/* Main Editorial Bento Canvas */}
      <main className="flex-1 w-full max-w-[1300px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 pb-28 lg:pb-12">
        {children}
      </main>

      {/* Floating Tactile-Grain Pill Mobile Bottom Dock */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom,0px),12px)] pointer-events-none">
        <nav
          aria-label="Primary mobile"
          className="pointer-events-auto mx-auto max-w-[460px] rounded-[36px] glass-pill px-2 py-1.5"
        >
          <div className="grid grid-cols-5 items-center h-[54px]">
            {mobileLeft.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    hapticTick(6);
                    onSelectTab(item.id);
                  }}
                  className={`am-press relative min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-[28px] ${
                    active ? 'text-accent font-bold' : 'text-ink-muted hover:text-ink font-medium'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mobileNavGlide"
                      className="absolute inset-x-1 inset-y-0.5 rounded-[28px] bg-accent-soft border border-accent/15"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                  <motion.span
                    animate={active ? { y: [0, -2.5, 0], scale: [1, 1.18, 1] } : { y: 0, scale: 1 }}
                    transition={SPRING_BOUNCE}
                    className="relative z-10 inline-flex"
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </motion.span>
                  <span className="relative z-10 text-[10px] whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}

            <div className="flex items-center justify-center">
              <motion.button
                type="button"
                whileHover={{ rotate: 90, scale: 1.07 }}
                whileTap={{ scale: 0.88, rotate: 45 }}
                transition={SPRING_BOUNCE}
                onClick={() => {
                  hapticTick(12);
                  onQuickAdd();
                }}
                aria-label={t.quickAdd}
                className="am-cta-gleam h-12 w-12 rounded-full bg-accent text-on-accent flex items-center justify-center shadow-lg"
              >
                <Plus className="h-6 w-6" />
              </motion.button>
            </div>

            {mobileRight.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    hapticTick(6);
                    onSelectTab(item.id);
                  }}
                  className={`am-press relative min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-[28px] ${
                    active ? 'text-accent font-bold' : 'text-ink-muted hover:text-ink font-medium'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mobileNavGlide"
                      className="absolute inset-x-1 inset-y-0.5 rounded-[28px] bg-accent-soft border border-accent/15"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                  <motion.span
                    animate={active ? { y: [0, -2.5, 0], scale: [1, 1.18, 1] } : { y: 0, scale: 1 }}
                    transition={SPRING_BOUNCE}
                    className="relative z-10 inline-flex"
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </motion.span>
                  <span className="relative z-10 text-[10px] whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      <OfflineIndicator />
    </div>
  );
};
