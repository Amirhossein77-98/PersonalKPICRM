import React from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  CalendarCheck2,
  Compass,
  Globe,
  Moon,
  Plus,
  Settings,
  Sun,
} from 'lucide-react';
import { usePreferences } from '../../hooks/usePreferences';
import type { AppTab } from '../../lib/types';
import { OfflineIndicator, PWAInstallButton } from '../pwa/PWAControls';
import { BrandMark } from '../ui/Primitives';

interface AppShellProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onQuickAdd: () => void;
  onToggleTheme: () => void;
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
  const { t, lang, theme, dir } = usePreferences();

  const navItems: Array<{ id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'today', label: t.navToday, icon: CalendarCheck2 },
    { id: 'goals', label: t.navGoals, icon: Compass },
    { id: 'analytics', label: t.navAnalytics, icon: BarChart3 },
    { id: 'settings', label: t.navSettings, icon: Settings },
  ];

  const mobileLeft = navItems.slice(0, 2);
  const mobileRight = navItems.slice(2, 4);

  return (
    <div dir={dir} className="min-h-dvh flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-dvh glass-chrome border-e border-line z-30">
        <div className="px-6 py-5 flex items-center gap-3 border-b border-line">
          <BrandMark size={28} />
          <span className="text-lg font-bold tracking-tight text-ink whitespace-nowrap">
            {t.brand}
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative w-full min-h-[44px] flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'text-accent'
                    : 'text-ink-secondary hover:text-ink hover:bg-elevated/70'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sidebarActivePill"
                    className="absolute inset-0 rounded-full bg-accent-soft border border-accent/20"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  />
                )}
                <Icon className="relative z-10 h-5 w-5 shrink-0" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-line space-y-3">
          <button
            type="button"
            onClick={onQuickAdd}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-accent text-on-accent text-sm font-semibold hover:bg-accent-hover shadow-sm transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>{t.quickAdd}</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleLang}
              className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-full border border-line bg-surface/60 text-xs font-medium text-ink-secondary hover:bg-elevated transition-colors whitespace-nowrap"
              aria-label={t.languageLabel}
            >
              <Globe className="h-3.5 w-3.5 shrink-0" />
              <span>{lang === 'fa' ? 'EN' : 'فارسی'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full border border-line bg-surface/60 text-ink-secondary hover:bg-elevated transition-colors"
              aria-label={t.themeLabel}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
          <div className="flex justify-center">
            <PWAInstallButton variant="compact" />
          </div>
        </div>
      </aside>

      {/* Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Mobile Top Bar (52px height to keep sticky Chrome <= 15% viewport) */}
        <header className="lg:hidden sticky top-0 z-30 h-[52px] px-4 flex items-center justify-between gap-3 glass-chrome border-b border-line">
          <div className="flex items-center gap-2 min-w-0">
            <BrandMark size={22} />
            <span className="text-base font-bold text-ink whitespace-nowrap truncate">
              {t.brand}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={onToggleLang}
              className="min-h-[36px] min-w-[36px] px-2.5 inline-flex items-center justify-center rounded-full border border-line bg-surface/50 text-xs font-semibold text-ink-secondary hover:bg-elevated transition-colors"
              aria-label={t.languageLabel}
            >
              {lang === 'fa' ? 'EN' : 'فا'}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-full border border-line bg-surface/50 text-ink-secondary hover:bg-elevated transition-colors"
              aria-label={t.themeLabel}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-28 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Floating Frosted Glass Pill Mobile Bottom Dock */}
      <div
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom,0px),12px)] pointer-events-none"
      >
        <nav
          aria-label="Primary"
          className="pointer-events-auto mx-auto max-w-md rounded-full glass-pill px-2 py-1.5"
        >
          <div className="grid grid-cols-5 items-center h-[52px]">
            {mobileLeft.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-full transition-colors ${
                    active ? 'text-accent' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mobileActivePill"
                      className="absolute inset-x-1 inset-y-0.5 rounded-full bg-accent-soft border border-accent/20"
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4" />
                  <span className="relative z-10 text-[10px] font-semibold whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}

            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={onQuickAdd}
                aria-label={t.quickAdd}
                className="h-12 w-12 rounded-full bg-accent text-on-accent flex items-center justify-center shadow-lg active:scale-95 transition-transform"
              >
                <Plus className="h-6 w-6" />
              </button>
            </div>

            {mobileRight.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-full transition-colors ${
                    active ? 'text-accent' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mobileActivePill"
                      className="absolute inset-x-1 inset-y-0.5 rounded-full bg-accent-soft border border-accent/20"
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4" />
                  <span className="relative z-10 text-[10px] font-semibold whitespace-nowrap">{item.label}</span>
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
