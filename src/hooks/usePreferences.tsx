import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getText } from '../lib/i18n';
import type { Language, ThemeMode } from '../lib/types';

interface PreferencesContextValue {
  lang: Language;
  dir: 'rtl' | 'ltr';
  theme: ThemeMode;
  defaultCurrency: string;
  t: ReturnType<typeof getText>;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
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
    metaTheme.forEach((m) => m.setAttribute('content', theme === 'dark' ? '#0B101B' : '#F6F7FA'));
    try {
      localStorage.setItem('madar_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const setLang = useCallback((next: Language) => setLangState(next), []);
  const toggleLang = useCallback(() => setLangState((prev) => (prev === 'fa' ? 'en' : 'fa')), []);
  const setTheme = useCallback((next: ThemeMode) => setThemeState(next), []);
  const toggleTheme = useCallback(() => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark')), []);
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
    defaultCurrency,
    t: getText(lang),
    setLang,
    toggleLang,
    setTheme,
    toggleTheme,
    setDefaultCurrency,
  };

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
};

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
