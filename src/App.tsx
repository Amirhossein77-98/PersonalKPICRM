import React, { useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { SimpleEntitySheets, type SimpleSheetMode } from './components/forms/SimpleEntitySheets';
import { AppShell } from './components/layout/AppShell';
import { ChangelogModal, PWAUpdatePrompt } from './components/pwa/UpdateAndChangelog';
import { CelebrationBurst } from './components/ui/CelebrationBurst';
import { AppErrorBoundary, BrandMark, ToastStack } from './components/ui/Primitives';
import { UndoToast } from './components/ui/UndoToast';
import { AccessRestrictedView } from './components/views/AccessRestrictedView';
import { ProgressView } from './components/views/ProgressView';
import { SettingsView } from './components/views/SettingsView';
import { SignInView } from './components/views/SignInView';
import { SimpleGoalsView } from './components/views/SimpleGoalsView';
import { SimpleTodayView } from './components/views/SimpleTodayView';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { GoalTreeProvider, useGoalTree } from './hooks/useGoalTree';
import { PreferencesProvider, usePreferences } from './hooks/usePreferences';
import { useWorkspace, WorkspaceProvider } from './hooks/useWorkspace';
import { revealTheme } from './lib/amMotion';
import type { AppTab } from './lib/types';

interface MadarWorkspaceProps {
  onOpenChangelog: () => void;
}

const MadarWorkspace: React.FC<MadarWorkspaceProps> = ({ onOpenChangelog }) => {
  const { user } = useAuth();
  const { lang, theme, toggleTheme, toggleLang, setLang } = usePreferences();
  const { goals, toasts, dismissToast, savePreferencesRemote } = useWorkspace();
  const { sprints, celebration, undoState, dismissCelebration, dismissUndo, triggerUndo } = useGoalTree();

  const [activeTab, setActiveTab] = useState<AppTab>('today');
  const [focusGoalId, setFocusGoalId] = useState<string | undefined>(undefined);
  const [sheetMode, setSheetMode] = useState<SimpleSheetMode>(null);

  const handleToggleTheme = (triggerEl?: HTMLElement | null) => {
    const next = theme === 'dark' ? 'light' : 'dark';
    revealTheme(triggerEl, () => {
      document.documentElement.classList.toggle('dark', next === 'dark');
      toggleTheme();
    }, next === 'dark');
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

  // Smart '+' button: if user has a goal+sprint, open New Task; otherwise open New Goal
  const handleQuickAdd = () => {
    const hasGoalAndSprint = goals.some((g) => g.status !== 'archived') && sprints.length > 0;
    if (hasGoalAndSprint) {
      setSheetMode({ kind: 'task' });
    } else {
      setSheetMode({ kind: 'goal' });
    }
  };

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onQuickAdd={handleQuickAdd}
        onToggleTheme={handleToggleTheme}
        onToggleLang={handleToggleLang}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 12, scale: 0.988 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.992 }}
            transition={{ duration: 0.24, ease: [0.2, 0.85, 0.22, 1] }}
          >
            {activeTab === 'today' && (
              <SimpleTodayView
                onNewGoal={() => setSheetMode({ kind: 'goal' })}
                onNewTask={(goalId, sprintId) => setSheetMode({ kind: 'task', goalId, sprintId })}
                onEditTask={(task) => setSheetMode({ kind: 'task', item: task })}
                onOpenGoalInTree={(gid) => {
                  setFocusGoalId(gid);
                  setActiveTab('goals');
                }}
              />
            )}

            {activeTab === 'goals' && (
              <SimpleGoalsView
                focusGoalId={focusGoalId}
                onNewGoal={() => setSheetMode({ kind: 'goal' })}
                onEditGoal={(goal) => setSheetMode({ kind: 'goal', item: goal })}
                onNewSprint={(goalId) => setSheetMode({ kind: 'sprint', goalId })}
                onEditSprint={(sprint) => setSheetMode({ kind: 'sprint', item: sprint })}
                onNewTask={(goalId, sprintId) => setSheetMode({ kind: 'task', goalId, sprintId })}
                onEditTask={(task) => setSheetMode({ kind: 'task', item: task })}
              />
            )}

            {activeTab === 'analytics' && <ProgressView />}

            {activeTab === 'settings' && (
              <SettingsView
                onToggleTheme={handleToggleTheme}
                onSelectLang={handleSelectLang}
                onOpenChangelog={onOpenChangelog}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </AppShell>

      <SimpleEntitySheets mode={sheetMode} onClose={() => setSheetMode(null)} />
      <CelebrationBurst event={celebration} onDismiss={dismissCelebration} />
      <UndoToast undoState={undoState} onUndo={triggerUndo} onDismiss={dismissUndo} />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
};

const AuthGate: React.FC = () => {
  const { user, authReady, checkingAccess, isAllowlisted } = useAuth();
  const [changelogOpen, setChangelogOpen] = useState(false);

  const renderContent = () => {
    if (!authReady || (user && checkingAccess)) {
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

    if (!isAllowlisted) {
      return <AccessRestrictedView />;
    }

    return (
      <WorkspaceProvider>
        <GoalTreeProvider>
          <MadarWorkspace onOpenChangelog={() => setChangelogOpen(true)} />
        </GoalTreeProvider>
      </WorkspaceProvider>
    );
  };

  return (
    <>
      {renderContent()}
      <PWAUpdatePrompt />
      <ChangelogModal
        forceOpen={changelogOpen}
        onCloseForce={() => setChangelogOpen(false)}
      />
    </>
  );
};

export default function App() {
  return (
    <AppErrorBoundary>
      <MotionConfig reducedMotion="user">
        <PreferencesProvider>
          <AuthProvider>
            <AuthGate />
          </AuthProvider>
        </PreferencesProvider>
      </MotionConfig>
    </AppErrorBoundary>
  );
}
