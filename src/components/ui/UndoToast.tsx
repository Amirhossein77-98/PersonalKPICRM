import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw, X } from 'lucide-react';
import type { UndoState } from '../../hooks/useGoalTree';
import { usePreferences } from '../../hooks/usePreferences';

interface UndoToastProps {
  undoState: UndoState | null;
  onUndo: () => Promise<void>;
  onDismiss: () => void;
}

export const UndoToast: React.FC<UndoToastProps> = ({ undoState, onUndo, onDismiss }) => {
  const { t, dir } = usePreferences();

  return (
    <div
      dir={dir}
      className="fixed bottom-24 lg:bottom-6 inset-x-4 z-[85] flex justify-center pointer-events-none"
    >
      <AnimatePresence>
        {undoState && (
          <motion.div
            key={undoState.id}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto max-w-md w-full sm:w-auto rounded-full glass-pill px-4 py-2 flex items-center gap-3"
          >
            <span className="text-xs font-semibold text-ink truncate max-w-[220px]">
              {undoState.message}
            </span>
            <button
              type="button"
              onClick={() => void onUndo()}
              className="min-h-[34px] px-3.5 rounded-full bg-accent text-on-accent text-xs font-bold inline-flex items-center gap-1.5 hover:bg-accent-hover transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.undo}</span>
            </button>
            <button
              type="button"
              onClick={onDismiss}
              aria-label={t.close}
              className="h-7 w-7 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-elevated shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
