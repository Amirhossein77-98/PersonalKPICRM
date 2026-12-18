import React, { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  Database,
  Download,
  FileSpreadsheet,
  Globe,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Rows3,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import { BOOTSTRAP_ADMIN_EMAIL, useAuth } from '../../hooks/useAuth';
import { useGoalTree } from '../../hooks/useGoalTree';
import { usePreferences } from '../../hooks/usePreferences';
import { useWorkspace } from '../../hooks/useWorkspace';
import { toLocalDigits } from '../../lib/calendar';
import { APP_VERSION } from '../../lib/changelog';
import { exportTasksCsv, exportWorkspaceJson } from '../../lib/exportData';
import { db } from '../../lib/firebase';
import { CATEGORY_COLOR_SWATCHES, CATEGORY_ICON_OPTIONS, getCategoryLabel } from '../../lib/i18n';
import { PWAInstallButton } from '../pwa/PWAControls';
import { triggerSwUpdateCheck } from '../pwa/UpdateAndChangelog';
import { CategoryIcon } from '../ui/Primitives';

interface AllowlistRow {
  email: string;
  label: string;
}

const EMAIL_RE = /^[^/\s]+@[^/\s]+\.[^/\s]+$/;

interface SettingsViewProps {
  onToggleTheme: () => void;
  onSelectLang: (lang: 'fa' | 'en') => void;
  onOpenChangelog: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  onToggleTheme,
  onSelectLang,
  onOpenChangelog,
}) => {
  const { user, isAdmin, signOut } = useAuth();
  const { t, lang, theme, density, setDensity, defaultCurrency, setDefaultCurrency } = usePreferences();
  const {
    categories,
    customCategories,
    goals,
    hasSampleData,
    savePreferencesRemote,
    saveCategory,
    deleteCategory,
    clearSampleData,
    pushToast,
  } = useWorkspace();
  const { sprints, tasks, loadSampleGoalTree } = useGoalTree();

  const [currInput, setCurrInput] = useState(defaultCurrency);
  const [showAddCat, setShowAddCat] = useState(false);
  const [nameFa, setNameFa] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [color, setColor] = useState(CATEGORY_COLOR_SWATCHES[0]);
  const [icon, setIcon] = useState(CATEGORY_ICON_OPTIONS[0]);
  const [busySample, setBusySample] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    try {
      const result = await triggerSwUpdateCheck();
      if (result === 'up-to-date') {
        pushToast(t.upToDateToast, 'info');
      } else if (result === 'unsupported') {
        pushToast(`${t.versionLabel} v${toLocalDigits(APP_VERSION, lang)}`, 'info');
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  // Admin Whitelist Allowlist state
  const [allowlist, setAllowlist] = useState<AllowlistRow[]>([]);
  const [wlEmail, setWlEmail] = useState('');
  const [wlLabel, setWlLabel] = useState('');
  const [wlBusy, setWlBusy] = useState(false);

  useEffect(() => {
    if (!isAdmin) {
      setAllowlist([]);
      return;
    }
    const q = query(collection(db, 'allowlist'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: AllowlistRow[] = snap.docs.map((d) => {
          const data = d.data() as { email?: string; label?: string };
          return {
            email: data.email || d.id,
            label: typeof data.label === 'string' ? data.label : '',
          };
        });
        rows.sort((a, b) => a.email.localeCompare(b.email));
        setAllowlist(rows);
      },
      (err) => {
        console.error('Allowlist listener error:', err);
      }
    );
    return unsub;
  }, [isAdmin]);

  const handleAddAllowlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    const emailKey = wlEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(emailKey) || emailKey.length < 5 || emailKey.length > 160) {
      pushToast(t.invalidEmailError, 'error');
      return;
    }
    setWlBusy(true);
    try {
      await setDoc(doc(db, 'allowlist', emailKey), {
        email: emailKey,
        label: wlLabel.trim().slice(0, 80),
        addedBy: user.uid,
        createdAt: serverTimestamp(),
      });
      setWlEmail('');
      setWlLabel('');
      pushToast(t.whitelistAddedToast, 'success');
    } catch (err) {
      console.error('Add allowlist failed:', err);
      pushToast(t.errorToast, 'error');
    } finally {
      setWlBusy(false);
    }
  };

  const handleRemoveAllowlist = async (emailKey: string) => {
    if (!isAdmin || emailKey === BOOTSTRAP_ADMIN_EMAIL) return;
    try {
      await deleteDoc(doc(db, 'allowlist', emailKey));
      pushToast(t.whitelistRemovedToast, 'info');
    } catch (err) {
      console.error('Remove allowlist failed:', err);
      pushToast(t.errorToast, 'error');
    }
  };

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
      else await loadSampleGoalTree();
    } finally {
      setBusySample(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">{t.navSettings}</h1>

      {/* Appearance & Language */}
      <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-5">
        <h2 className="text-base font-semibold text-ink">{t.appearance}</h2>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {theme === 'dark' ? <Moon className="h-4 w-4 text-accent" /> : <Sun className="h-4 w-4 text-accent" />}
            <span className="text-sm font-medium text-ink">{t.themeLabel}</span>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-full bg-elevated/80 border border-line">
            <button
              type="button"
              onClick={() => { if (theme !== 'light') onToggleTheme(); }}
              className={`min-h-[34px] px-4 rounded-full text-xs font-semibold transition-all ${
                theme === 'light' ? 'bg-accent text-on-accent shadow-xs' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {t.light}
            </button>
            <button
              type="button"
              onClick={() => { if (theme !== 'dark') onToggleTheme(); }}
              className={`min-h-[34px] px-4 rounded-full text-xs font-semibold transition-all ${
                theme === 'dark' ? 'bg-accent text-on-accent shadow-xs' : 'text-ink-secondary hover:text-ink'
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
          <div className="flex items-center gap-1 p-1 rounded-full bg-elevated/80 border border-line">
            <button
              type="button"
              onClick={() => onSelectLang('fa')}
              className={`min-h-[34px] px-4 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                lang === 'fa' ? 'bg-accent text-on-accent shadow-xs' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {t.persianOption}
            </button>
            <button
              type="button"
              onClick={() => onSelectLang('en')}
              className={`min-h-[34px] px-4 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                lang === 'en' ? 'bg-accent text-on-accent shadow-xs' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {t.englishOption}
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-line">
          <div className="flex items-center gap-3">
            <Rows3 className="h-4 w-4 text-accent" />
            <span className="text-sm font-medium text-ink">{t.densityLabel}</span>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-full bg-elevated/80 border border-line">
            <button
              type="button"
              onClick={() => setDensity('comfortable')}
              className={`min-h-[34px] px-4 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                density === 'comfortable' ? 'bg-accent text-on-accent shadow-xs' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {t.densityComfortable}
            </button>
            <button
              type="button"
              onClick={() => setDensity('compact')}
              className={`min-h-[34px] px-4 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                density === 'compact' ? 'bg-accent text-on-accent shadow-xs' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {t.densityCompact}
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
              className="w-32 min-h-[40px] rounded-full border border-line bg-surface/80 px-4 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <button
              type="button"
              onClick={handleCurrencySave}
              className="min-h-[40px] px-5 rounded-full bg-accent-soft text-accent text-xs font-semibold hover:opacity-90"
            >
              {t.save}
            </button>
          </div>
        </div>
      </section>

      {/* Categories CRUD */}
      <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink">{t.manageCategories}</h2>
          <button
            type="button"
            onClick={() => setShowAddCat((p) => !p)}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-4 rounded-full bg-accent-soft text-accent text-xs font-semibold"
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

      {/* Admin-only Whitelist Allowlist */}
      {isAdmin && (
        <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-accent" />
                <span>{t.whitelistTitle}</span>
              </h2>
              <p className="mt-1 text-xs text-ink-secondary">{t.whitelistDesc}</p>
            </div>
          </div>

          <form onSubmit={(e) => void handleAddAllowlist(e)} className="flex flex-col sm:flex-row gap-2">
            <input
              type="email"
              required
              dir="ltr"
              value={wlEmail}
              onChange={(e) => setWlEmail(e.target.value)}
              placeholder={t.emailPlaceholder}
              className="flex-1 min-h-[42px] rounded-full border border-line bg-surface/80 px-4 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <input
              type="text"
              maxLength={80}
              value={wlLabel}
              onChange={(e) => setWlLabel(e.target.value)}
              placeholder={t.labelPlaceholder}
              className="sm:w-44 min-h-[42px] rounded-full border border-line bg-surface/80 px-4 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <button
              type="submit"
              disabled={wlBusy}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-5 rounded-full bg-accent text-on-accent text-xs font-semibold hover:bg-accent-hover disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.addEmail}</span>
            </button>
          </form>

          <div className="space-y-2">
            {/* Pinned bootstrap admin */}
            <div className="flex items-center justify-between gap-3 rounded-full border border-accent/25 bg-accent-soft/45 px-4 py-2.5">
              <span className="text-xs font-semibold text-ink truncate" dir="ltr">
                {BOOTSTRAP_ADMIN_EMAIL}
              </span>
              <span className="text-[11px] font-semibold px-3 py-0.5 rounded-full bg-accent text-on-accent shrink-0">
                {t.ownerBadge}
              </span>
            </div>

            {allowlist
              .filter((row) => row.email !== BOOTSTRAP_ADMIN_EMAIL)
              .map((row) => (
                <div
                  key={row.email}
                  className="flex items-center justify-between gap-3 rounded-full border border-line bg-surface/55 px-4 py-2"
                >
                  <div className="min-w-0 flex flex-col sm:flex-row sm:items-center sm:gap-2">
                    <span className="text-xs font-medium text-ink truncate" dir="ltr">
                      {row.email}
                    </span>
                    {row.label && (
                      <span className="text-[11px] text-ink-muted truncate">· {row.label}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRemoveAllowlist(row.email)}
                    className="min-h-[32px] min-w-[32px] rounded-full inline-flex items-center justify-center text-ink-muted hover:text-rose-600 hover:bg-rose-500/10 shrink-0"
                    aria-label={t.delete}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Backup & Export */}
      <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-semibold text-ink">{t.exportSectionTitle}</h2>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              exportWorkspaceJson({
                app: 'madar',
                version: APP_VERSION,
                exportedAt: new Date().toISOString(),
                categories,
                goals,
                sprints,
                tasks,
              });
              pushToast(t.exportedToast);
            }}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 rounded-full bg-accent-soft text-accent text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            <Download className="h-4 w-4" />
            <span>{t.exportJson}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportTasksCsv(goals, sprints, tasks, lang);
              pushToast(t.exportedToast);
            }}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 rounded-full border border-line bg-surface/75 text-sm font-medium text-ink hover:bg-elevated transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>{t.exportCsv}</span>
          </button>
        </div>
      </section>

      {/* PWA & Data */}
      <section className="rounded-3xl glass-card p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-semibold text-ink">{t.appSection}</h2>
        <div className="flex flex-wrap items-center gap-3">
          <PWAInstallButton variant="card" />
          <button
            type="button"
            disabled={checkingUpdate}
            onClick={() => void handleCheckUpdate()}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 rounded-full border border-line bg-surface/75 text-sm font-medium text-ink hover:bg-elevated disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`h-4 w-4 text-accent ${checkingUpdate ? 'animate-spin' : ''}`} />
            <span>{checkingUpdate ? t.checkingUpdates : t.checkUpdates}</span>
          </button>
          <button
            type="button"
            onClick={onOpenChangelog}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 rounded-full border border-line bg-surface/75 text-sm font-medium text-ink hover:bg-elevated transition-colors"
          >
            <Sparkles className="h-4 w-4 text-accent" />
            <span>{t.whatsNew}</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-accent-soft text-accent tabular-nums">
              v{toLocalDigits(APP_VERSION, lang)}
            </span>
          </button>
          <button
            type="button"
            disabled={busySample}
            onClick={() => void handleSampleToggle()}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 rounded-full border border-line bg-surface/75 text-sm font-medium text-ink hover:bg-elevated disabled:opacity-60 transition-colors"
          >
            <Database className="h-4 w-4 text-ink-secondary" />
            <span>{hasSampleData ? t.clearSampleData : t.loadSample}</span>
          </button>
        </div>
      </section>

      {/* Account */}
      <section className="rounded-3xl glass-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 rounded-full border border-rose-500/30 text-rose-600 dark:text-rose-400 text-sm font-medium hover:bg-rose-500/10 transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="h-4 w-4" />
          <span>{t.signOut}</span>
        </button>
      </section>
    </div>
  );
};
