import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getText } from '../lib/i18n';
import type { Language, ListDensity, ThemeMode } from '../lib/types';

interface PreferencesContextValue {
  lang: Language;
  dir: 'rtl' | 'ltr';
  theme: ThemeMode;
  density: ListDensity;
  guideDismissed: boolean;
  defaultCurrency: string;
  t: ReturnType<typeof getText>;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setDensity: (density: ListDensity) => void;
  setGuideDismissed: (dismissed: boolean) => void;
  setDefaultCurrency: (curr: string) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('madar_lang');
      return saved === 'en' ? 'en' : 'fa';
    } catch {
      return 'fa';
    }
  });

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('madar_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [density, setDensityState] = useState<ListDensity>(() => {
    try {
      return localStorage.getItem('madar_density') === 'compact' ? 'compact' : 'comfortable';
    } catch {
      return 'comfortable';
    }
  });

  const [guideDismissed, setGuideDismissedState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('madar_guide_dismissed') === '1';
    } catch {
      return false;
    }
  });

  const [defaultCurrency, setDefaultCurrencyState] = useState<string>(() => {
    try {
      return localStorage.getItem('madar_currency') || (lang === 'fa' ? 'تومان' : 'USD');
    } catch {
      return 'تومان';
    }
  });

  useEffect(() => {
    const dir = lang === 'fa' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    try {
      localStorage.setItem('madar_lang', lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    const metaTheme = document.querySelectorAll('meta[name="theme-color"]');
    metaTheme.forEach((m) => m.setAttribute('content', theme === 'dark' ? '#090E18' : '#F4F6FA'));
    try {
      localStorage.setItem('madar_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.density = density;
    try {
      localStorage.setItem('madar_density', density);
    } catch {
      // ignore storage errors
    }
  }, [density]);

  const setLang = useCallback((next: Language) => setLangState(next), []);
  const toggleLang = useCallback(() => setLangState((prev) => (prev === 'fa' ? 'en' : 'fa')), []);
  const setTheme = useCallback((next: ThemeMode) => setThemeState(next), []);
  const toggleTheme = useCallback(() => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark')), []);
  const setDensity = useCallback((next: ListDensity) => setDensityState(next), []);
  const setGuideDismissed = useCallback((dismissed: boolean) => {
    setGuideDismissedState(dismissed);
    try {
      localStorage.setItem('madar_guide_dismissed', dismissed ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, []);
  const setDefaultCurrency = useCallback((curr: string) => {
    const clean = curr.trim().slice(0, 16) || 'USD';
    setDefaultCurrencyState(clean);
    try {
      localStorage.setItem('madar_currency', clean);
    } catch {
      // ignore storage errors
    }
  }, []);

  const value: PreferencesContextValue = {
    lang,
    dir: lang === 'fa' ? 'rtl' : 'ltr',
    theme,
    density,
    guideDismissed,
    defaultCurrency,
    t: getText(lang),
    setLang,
    toggleLang,
    setTheme,
    toggleTheme,
    setDensity,
    setGuideDismissed,
    setDefaultCurrency,
  };

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
};

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
