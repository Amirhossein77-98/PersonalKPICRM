import React, { useState } from 'react';
import { Database, Globe, LogOut, Moon, Plus, Sun, Trash2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { usePreferences } from '../../hooks/usePreferences';
import { useWorkspace } from '../../hooks/useWorkspace';
import { CATEGORY_COLOR_SWATCHES, CATEGORY_ICON_OPTIONS, getCategoryLabel } from '../../lib/i18n';
import { PWAInstallButton } from '../pwa/PWAControls';
import { CategoryIcon } from '../ui/Primitives';

interface SettingsViewProps {
  onToggleTheme: () => void;
  onSelectLang: (lang: 'fa' | 'en') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onToggleTheme, onSelectLang }) => {
  const { user, signOut } = useAuth();
  const { t, lang, theme, defaultCurrency, setDefaultCurrency } = usePreferences();
  const {
    categories,
    customCategories,
    hasSampleData,
    savePreferencesRemote,
    saveCategory,
    deleteCategory,
    loadSampleData,
    clearSampleData,
  } = useWorkspace();

  const [currInput, setCurrInput] = useState(defaultCurrency);
  const [showAddCat, setShowAddCat] = useState(false);
  const [nameFa, setNameFa] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [color, setColor] = useState(CATEGORY_COLOR_SWATCHES[0]);
  const [icon, setIcon] = useState(CATEGORY_ICON_OPTIONS[0]);
  const [busySample, setBusySample] = useState(false);

  const handleCurrencySave = () => {
    const clean = currInput.trim() || 'USD';
    setDefaultCurrency(clean);
    void savePreferencesRemote({ defaultCurrency: clean });
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameFa.trim() && !nameEn.trim()) return;
    await saveCategory({ nameFa, nameEn, color, icon });
    setNameFa('');
    setNameEn('');
    setShowAddCat(false);
  };

  const handleSampleToggle = async () => {
    setBusySample(true);
    try {
      if (hasSampleData) await clearSampleData();
      else await loadSampleData();
    } finally {
      setBusySample(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">{t.navSettings}</h1>

      {/* Appearance & Language */}
      <section className="rounded-3xl surface-card p-5 sm:p-6 space-y-5">
        <h2 className="text-base font-semibold text-ink">{t.appearance}</h2>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {theme === 'dark' ? <Moon className="h-4 w-4 text-accent" /> : <Sun className="h-4 w-4 text-accent" />}
            <span className="text-sm font-medium text-ink">{t.themeLabel}</span>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-elevated">
            <button
              type="button"
              onClick={() => { if (theme !== 'light') onToggleTheme(); }}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                theme === 'light' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary'
              }`}
            >
              {t.light}
            </button>
            <button
              type="button"
              onClick={() => { if (theme !== 'dark') onToggleTheme(); }}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                theme === 'dark' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary'
              }`}
            >
              {t.dark}
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-line">
          <div className="flex items-center gap-3">
            <Globe className="h-4 w-4 text-accent" />
            <span className="text-sm font-medium text-ink">{t.languageLabel}</span>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-elevated">
            <button
              type="button"
              onClick={() => onSelectLang('fa')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                lang === 'fa' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary'
              }`}
            >
              {t.persianOption}
            </button>
            <button
              type="button"
              onClick={() => onSelectLang('en')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                lang === 'en' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary'
              }`}
            >
              {t.englishOption}
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-line">
          <label className="text-sm font-medium text-ink" htmlFor="default-curr-input">
            {t.defaultCurrencyLabel}
          </label>
          <div className="flex items-center gap-2">
            <input
              id="default-curr-input"
              type="text"
              maxLength={16}
              value={currInput}
              onChange={(e) => setCurrInput(e.target.value)}
              className="w-32 min-h-[40px] rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <button
              type="button"
              onClick={handleCurrencySave}
              className="min-h-[40px] px-4 rounded-xl bg-accent-soft text-accent text-xs font-semibold hover:opacity-90"
            >
              {t.save}
            </button>
          </div>
        </div>
      </section>

      {/* Categories CRUD */}
      <section className="rounded-3xl surface-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink">{t.manageCategories}</h2>
          <button
            type="button"
            onClick={() => setShowAddCat((p) => !p)}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-accent-soft text-accent text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t.addCategory}</span>
          </button>
        </div>

        {showAddCat && (
          <form onSubmit={(e) => void handleAddCategory(e)} className="rounded-2xl bg-elevated/60 p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                maxLength={60}
                value={nameFa}
                onChange={(e) => setNameFa(e.target.value)}
                placeholder={t.categoryNameFa}
                className="min-h-[42px] rounded-xl border border-line bg-surface px-3 text-sm text-ink"
              />
              <input
                type="text"
                maxLength={60}
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder={t.categoryNameEn}
                dir="ltr"
                className="min-h-[42px] rounded-xl border border-line bg-surface px-3 text-sm text-ink"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw}
                  type="button"
                  onClick={() => setColor(sw)}
                  className={`h-7 w-7 rounded-full transition-transform ${
                    color === sw ? 'ring-2 ring-offset-2 ring-ink scale-105' : ''
                  }`}
                  style={{ backgroundColor: sw }}
                  aria-label={sw}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_ICON_OPTIONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setIcon(ic)}
                  className={`min-h-[38px] min-w-[38px] rounded-xl inline-flex items-center justify-center border transition-colors ${
                    icon === ic ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-surface text-ink-secondary'
                  }`}
                  aria-label={ic}
                >
                  <CategoryIcon name={ic} className="h-4 w-4" />
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddCat(false)}
                className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-ink-secondary hover:bg-surface"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[38px] px-4 rounded-xl bg-accent text-on-accent text-xs font-semibold"
              >
                {t.create}
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {categories.map((cat) => {
            const isCustom = customCategories.some((c) => c.id === cat.id);
            return (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${cat.color}1C` }}
                  >
                    <CategoryIcon name={cat.icon} color={cat.color} className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-medium text-ink truncate">
                    {getCategoryLabel(cat, lang)}
                  </span>
                </div>
                {isCustom && (
                  <button
                    type="button"
                    onClick={() => void deleteCategory(cat.id)}
                    className="min-h-[34px] min-w-[34px] rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-rose-600 hover:bg-rose-500/10"
                    aria-label={t.delete}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* PWA & Data */}
      <section className="rounded-3xl surface-card p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-semibold text-ink">{t.appSection}</h2>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PWAInstallButton variant="card" />
          <button
            type="button"
            disabled={busySample}
            onClick={() => void handleSampleToggle()}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl border border-line bg-surface text-sm font-medium text-ink hover:bg-elevated disabled:opacity-60 transition-colors"
          >
            <Database className="h-4 w-4 text-ink-secondary" />
            <span>{hasSampleData ? t.clearSampleData : t.loadSample}</span>
          </button>
        </div>
      </section>

      {/* Account */}
      <section className="rounded-3xl surface-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xs text-ink-muted">{t.accountLabel}</div>
          <div className="mt-0.5 text-sm font-semibold text-ink truncate">
            {user?.displayName || user?.email || 'User'}
          </div>
          <p className="mt-1 text-xs text-ink-muted">{t.cloudSyncNote}</p>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 text-sm font-medium hover:bg-rose-500/10 transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="h-4 w-4" />
          <span>{t.signOut}</span>
        </button>
      </section>
    </div>
  );
};
