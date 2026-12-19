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
            transition={{ duration: 0.22, ease: [0.2, 0.85, 0.22, 1] }}
            className="pointer-events-auto max-w-md w-full sm:w-auto rounded-full bg-ink text-canvas px-4 py-2 shadow-xl flex items-center gap-3"
          >
            <span className="text-xs font-semibold truncate max-w-[220px]">
              {undoState.message}
            </span>
            <button
              type="button"
              onClick={() => void onUndo()}
              className="am-press min-h-[34px] px-3.5 rounded-full bg-accent text-on-accent text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.undo}</span>
            </button>
            <button
              type="button"
              onClick={onDismiss}
              aria-label={t.close}
              className="am-press h-7 w-7 rounded-full inline-flex items-center justify-center opacity-75 hover:opacity-100 shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
