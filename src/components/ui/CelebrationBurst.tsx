import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles, Trophy, Zap } from 'lucide-react';
import type { CelebrationEvent } from '../../hooks/useGoalTree';
import { hapticTick } from '../../lib/amMotion';

const PARTICLES = Array.from({ length: 16 }, (_, i) => {
  const angle = (i / 16) * Math.PI * 2;
  const dist = i % 2 === 0 ? 78 : 54;
  return {
    id: i,
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * (dist * 0.72),
    rot: (i % 2 === 0 ? 1 : -1) * (120 + i * 18),
    shape: i % 3 === 0 ? 'rounded-sm' : 'rounded-full',
    size: i % 3 === 0 ? 'h-2.5 w-1.5' : 'h-2.5 w-2.5',
    color: ['#60A5FA', '#38BDF8', '#FD9966', '#818CF8', '#2563EB', '#FBBF24'][i % 6],
  };
});

export const CelebrationBurst: React.FC<{
  event: CelebrationEvent | null;
  onDismiss: () => void;
}> = ({ event, onDismiss }) => {
  useEffect(() => {
    if (!event) return;
    if (event.tier === 'goal') hapticTick([25, 40, 25, 40, 50]);
    else if (event.tier === 'sprint') hapticTick([20, 35, 30]);
    else hapticTick(14);
  }, [event]);

  return (
    <div className="fixed inset-x-0 top-20 z-[85] flex justify-center pointer-events-none px-4">
      <AnimatePresence>
        {event && (
          <motion.div
            key={event.id}
            initial={{ opacity: 0, y: 20, scale: 0.78 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -22, scale: 0.88 }}
            transition={{ type: 'spring', stiffness: 460, damping: 20 }}
            whileTap={{ scale: 0.94 }}
            onClick={onDismiss}
            className="relative pointer-events-auto cursor-pointer"
          >
            {/* Rich 16-particle dual-ring confetti burst */}
            {PARTICLES.map((p) => (
              <motion.span
                key={p.id}
                initial={{ x: 0, y: 0, scale: 1, opacity: 1, rotate: 0 }}
                animate={{ x: p.x, y: p.y, scale: 0.15, opacity: 0, rotate: p.rot }}
                transition={{
                  duration: event.tier === 'task' ? 0.7 : 1.05,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`absolute start-1/2 top-1/2 pointer-events-none ${p.shape} ${p.size}`}
                style={{ backgroundColor: p.color }}
              />
            ))}

            <div
              className={`relative flex items-center gap-2.5 rounded-full px-5 py-2.5 text-sm font-bold shadow-2xl border backdrop-blur-xl ${
                event.tier === 'goal'
                  ? 'bg-amber-500/95 text-slate-950 border-amber-300'
                  : event.tier === 'sprint'
                    ? 'bg-blue-600/95 text-white border-sky-300'
                    : 'bg-accent text-on-accent border-white/30'
              }`}
            >
              <motion.span
                animate={{ rotate: [0, -18, 16, 0], scale: [1, 1.25, 1] }}
                transition={{ duration: 0.45 }}
              >
                {event.tier === 'goal' ? (
                  <Trophy className="h-4 w-4 shrink-0" />
                ) : event.tier === 'sprint' ? (
                  <Zap className="h-4 w-4 shrink-0" />
                ) : (
                  <Sparkles className="h-4 w-4 shrink-0" />
                )}
              </motion.span>
              <span className="whitespace-nowrap">{event.label}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
