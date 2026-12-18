import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { EntityFormSheet, type EntityFormMode } from './components/forms/EntityFormSheet';
import { QuickCheckInSheet } from './components/forms/QuickCheckInSheet';
import { AppShell } from './components/layout/AppShell';
import { AppErrorBoundary, BrandMark, ToastStack } from './components/ui/Primitives';
import { AnalyticsView } from './components/views/AnalyticsView';
import { GoalsView } from './components/views/GoalsView';
import { SettingsView } from './components/views/SettingsView';
import { SignInView } from './components/views/SignInView';
import { TodayView } from './components/views/TodayView';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { PreferencesProvider, usePreferences } from './hooks/usePreferences';
import { useWorkspace, WorkspaceProvider } from './hooks/useWorkspace';
import type { AppTab, KPI, TargetItem } from './lib/types';

const MadarWorkspace: React.FC = () => {
  const { user, authReady } = useAuth();
  const { lang, theme, toggleTheme, toggleLang, setLang } = usePreferences();
  const { toasts, dismissToast, savePreferencesRemote } = useWorkspace();

  const [activeTab, setActiveTab] = useState<AppTab>('today');
  const [analyticsFocusKpiId, setAnalyticsFocusKpiId] = useState<string | undefined>(undefined);
  const [formMode, setFormMode] = useState<EntityFormMode>(null);
  const [checkInKpi, setCheckInKpi] = useState<KPI | null>(null);
  const [checkInTarget, setCheckInTarget] = useState<TargetItem | null>(null);

  const handleToggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    toggleTheme();
    if (user) void savePreferencesRemote({ theme: next });
  };

  const handleToggleLang = () => {
    const next = lang === 'fa' ? 'en' : 'fa';
    toggleLang();
    if (user) void savePreferencesRemote({ lang: next });
  };

  const handleSelectLang = (next: 'fa' | 'en') => {
    setLang(next);
    if (user) void savePreferencesRemote({ lang: next });
  };

  if (!authReady) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-canvas">
        <div className="animate-pulse">
          <BrandMark size={40} />
        </div>
      </div>
    );
  }

  if (!user) {
    return <SignInView />;
  }

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onQuickAdd={() => setFormMode({ kind: 'kpi' })}
        onToggleTheme={handleToggleTheme}
        onToggleLang={handleToggleLang}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'today' && (
              <TodayView
                onOpenCheckInKpi={(k) => setCheckInKpi(k)}
                onOpenCheckInTarget={(ti) => setCheckInTarget(ti)}
                onEditGoal={(g) => setFormMode({ kind: 'goal', item: g })}
                onEditKpi={(k) => setFormMode({ kind: 'kpi', item: k })}
                onEditTarget={(ti) => setFormMode({ kind: 'target', item: ti })}
                onCreateFirst={() => setFormMode({ kind: 'goal' })}
                onOpenAnalytics={(kpiId) => {
                  setAnalyticsFocusKpiId(kpiId);
                  setActiveTab('analytics');
                }}
              />
            )}

            {activeTab === 'goals' && (
              <GoalsView
                onNewGoal={() => setFormMode({ kind: 'goal' })}
                onNewKpi={() => setFormMode({ kind: 'kpi' })}
                onNewTarget={() => setFormMode({ kind: 'target' })}
                onNewLink={() => setFormMode({ kind: 'link' })}
                onEditGoal={(g) => setFormMode({ kind: 'goal', item: g })}
                onEditKpi={(k) => setFormMode({ kind: 'kpi', item: k })}
                onEditTarget={(ti) => setFormMode({ kind: 'target', item: ti })}
                onCheckInKpi={(k) => setCheckInKpi(k)}
              />
            )}

            {activeTab === 'analytics' && (
              <AnalyticsView
                initialKpiId={analyticsFocusKpiId}
                onCheckInKpi={(k) => setCheckInKpi(k)}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                onToggleTheme={handleToggleTheme}
                onSelectLang={handleSelectLang}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </AppShell>

      <QuickCheckInSheet
        kpi={checkInKpi}
        target={checkInTarget}
        onClose={() => {
          setCheckInKpi(null);
          setCheckInTarget(null);
        }}
      />

      <EntityFormSheet
        mode={formMode}
        onChangeKind={(kind) => setFormMode({ kind })}
        onClose={() => setFormMode(null)}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
};

export default function App() {
  return (
    <AppErrorBoundary>
      <PreferencesProvider>
        <AuthProvider>
          <WorkspaceProvider>
            <MadarWorkspace />
          </WorkspaceProvider>
        </AuthProvider>
      </PreferencesProvider>
    </AppErrorBoundary>
  );
}
