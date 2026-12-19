import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { usePreferences } from '../../hooks/usePreferences';

export const AccessRestrictedView: React.FC = () => {
  const { user, signOut, recheckAccess } = useAuth();
  const { t, dir } = usePreferences();
  const [checking, setChecking] = useState(false);

  const handleRecheck = async () => {
    setChecking(true);
    try {
      await recheckAccess();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div dir={dir} className="min-h-dvh flex items-center justify-center p-5">
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md rounded-[32px] surface-card p-8 text-center space-y-5"
      >
        <div className="mx-auto h-16 w-16 rounded-[22px] bg-[var(--am-peach)] text-[#8c3d0d] dark:text-[#ffd8bf] flex items-center justify-center">
          <ShieldAlert className="h-8 w-8" />
        </div>

        <div>
          <h1 className="text-xl font-bold text-ink">{t.accessRestrictedTitle}</h1>
          <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
            {t.accessRestrictedDesc}
          </p>
          {user?.email && (
            <div className="mt-3 inline-flex items-center rounded-full bg-elevated px-4 py-1.5 text-xs font-medium text-ink-secondary tabular-nums" dir="ltr">
              {user.email}
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-2">
          <button
            type="button"
            disabled={checking}
            onClick={() => void handleRecheck()}
            className="w-full sm:flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-full bg-accent text-on-accent text-sm font-semibold hover:bg-accent-hover disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
            <span>{t.checkAccessAgain}</span>
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-5 rounded-full border border-line bg-surface text-sm font-medium text-ink hover:bg-elevated transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};
