import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles, Trophy, Zap } from 'lucide-react';
import type { CelebrationEvent } from '../../hooks/useGoalTree';

const PARTICLES = Array.from({ length: 10 }, (_, i) => {
  const angle = (i / 10) * Math.PI * 2;
  return {
    id: i,
    x: Math.cos(angle) * (62 + (i % 2) * 18),
    y: Math.sin(angle) * (48 + (i % 3) * 12),
    color: ['#22D3EE', '#10B981', '#F59E0B', '#A855F7', '#38BDF8'][i % 5],
  };
});

export const CelebrationBurst: React.FC<{
  event: CelebrationEvent | null;
  onDismiss: () => void;
}> = ({ event, onDismiss }) => {
  return (
    <div className="fixed inset-x-0 top-20 z-[85] flex justify-center pointer-events-none px-4">
      <AnimatePresence>
        {event && (
          <motion.div
            key={event.id}
            initial={{ opacity: 0, y: 16, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -18, scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            onClick={onDismiss}
            className="relative pointer-events-auto"
          >
            {/* Radial Burst Particles */}
            {PARTICLES.map((p) => (
              <motion.span
                key={p.id}
                initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                animate={{ x: p.x, y: p.y, scale: 0.2, opacity: 0 }}
                transition={{ duration: event.tier === 'task' ? 0.65 : 0.95, ease: 'easeOut' }}
                className="absolute start-1/2 top-1/2 h-2.5 w-2.5 rounded-full pointer-events-none"
                style={{ backgroundColor: p.color }}
              />
            ))}

            <div
              className={`relative flex items-center gap-2.5 rounded-full px-5 py-2.5 text-sm font-bold shadow-2xl border backdrop-blur-xl ${
                event.tier === 'goal'
                  ? 'bg-amber-500/95 text-slate-950 border-amber-300'
                  : event.tier === 'sprint'
                    ? 'bg-emerald-500/95 text-white border-emerald-300'
                    : 'bg-accent text-on-accent border-white/30'
              }`}
            >
              {event.tier === 'goal' ? (
                <Trophy className="h-4 w-4 shrink-0" />
              ) : event.tier === 'sprint' ? (
                <Zap className="h-4 w-4 shrink-0" />
              ) : (
                <Sparkles className="h-4 w-4 shrink-0" />
              )}
              <span className="whitespace-nowrap">{event.label}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
