import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { hapticTick, SPRING_BOUNCE } from '../../lib/amMotion';

interface OrbitBloomProps {
  /** Progress percentage 0..100 */
  pct: number;
  size?: number;
}

/**
 * Interactive AMDesignPro Progress Artwork (Blue + Warm Peach):
 *   0%      -> Resting seed below the horizon sun
 *   1–49%   -> Seedling stem rises gently
 *   50–99%  -> Two curved sky leaves sway softly
 *   100%    -> Full porcelain & coral-peach bloom glows
 * Responds to hover and click with playful spring bounce.
 */
export const OrbitBloom: React.FC<OrbitBloomProps> = ({ pct, size = 124 }) => {
  const [winkCount, setWinkCount] = useState(0);
  const clamped = Math.max(0, Math.min(100, pct));
  const stage: 0 | 1 | 2 | 3 =
    clamped >= 100 ? 3 : clamped >= 50 ? 2 : clamped > 0 ? 1 : 0;

  return (
    <motion.button
      type="button"
      onClick={() => {
        hapticTick(10);
        setWinkCount((c) => c + 1);
      }}
      whileHover={{ scale: 1.07, rotate: 2 }}
      whileTap={{ scale: 0.92, rotate: -3 }}
      animate={winkCount > 0 ? { scale: [1, 1.12, 0.96, 1] } : undefined}
      transition={SPRING_BOUNCE}
      aria-label={`${Math.round(clamped)}%`}
      className="shrink-0 rounded-full focus-visible:outline-white cursor-pointer"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        aria-hidden="true"
        className="overflow-visible"
      >
        {/* Horizon sun (warm peach breathing pulse) */}
        <motion.circle
          cx="60"
          cy={stage === 0 ? 74 : stage === 1 ? 66 : 56}
          r={stage === 3 ? 28 : 22}
          fill="#fd9966"
          animate={{
            cy: stage === 0 ? 74 : stage === 1 ? 66 : 56,
            r: stage === 3 ? [28, 30.5, 28] : [22, 23.5, 22],
            opacity: stage === 3 ? [0.9, 1, 0.9] : [0.72, 0.85, 0.72],
          }}
          transition={{
            cy: { duration: 0.4, ease: [0.2, 0.85, 0.22, 1] },
            r: { duration: 3.8, repeat: Infinity, ease: 'easeInOut' },
            opacity: { duration: 3.8, repeat: Infinity, ease: 'easeInOut' },
          }}
        />

        {/* Soft ground mound (deep cobalt flat fill) */}
        <path
          d="M16 94C28 79 92 79 104 94C104 99 98 103 60 103C22 103 16 99 16 94Z"
          fill="#255199"
        />

        {/* Structural stem (rises smoothly) */}
        {stage >= 1 && (
          <motion.path
            d={stage === 1 ? 'M60 88Q60 72 60 62' : 'M60 88Q59 64 60 44'}
            stroke="#dbeafe"
            strokeWidth="5"
            strokeLinecap="round"
            initial={{ pathLength: 0.35, y: 4 }}
            animate={{ pathLength: 1, y: 0 }}
            transition={{ duration: 0.38, ease: [0.2, 0.85, 0.22, 1] }}
          />
        )}

        {/* Stage 0: Resting seed (gentle nod) */}
        {stage === 0 && (
          <motion.ellipse
            cx="60"
            cy="86"
            rx="11"
            ry="7.5"
            fill="#dbeafe"
            stroke="#091833"
            strokeWidth="3"
            style={{ transformOrigin: '60px 86px' }}
            animate={{ rotate: [-18, -14, -18] }}
            transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}

        {/* Stage 1+: Left curved sky leaf (gentle sway) */}
        {stage >= 1 && (
          <motion.path
            d={
              stage === 1
                ? 'M60 74Q44 70 40 58Q54 58 60 74Z'
                : 'M60 74Q38 70 30 52Q52 50 60 74Z'
            }
            fill="#7cc4ff"
            stroke="#091833"
            strokeWidth="2.5"
            strokeLinejoin="round"
            style={{ transformOrigin: '60px 74px' }}
            animate={{ rotate: [-3, 2, -3] }}
            transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}

        {/* Stage 2+: Right curved sky leaf (gentle counter-sway) */}
        {stage >= 2 && (
          <motion.path
            d="M60 66Q82 62 90 44Q68 42 60 66Z"
            fill="#7cc4ff"
            stroke="#091833"
            strokeWidth="2.5"
            strokeLinejoin="round"
            style={{ transformOrigin: '60px 66px' }}
            animate={{ rotate: [3, -2, 3] }}
            transition={{ duration: 4.6, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}

        {/* Stage 3: Settled Bloom (coral center + slow-breathing porcelain petals) */}
        {stage === 3 && (
          <motion.g
            style={{ transformOrigin: '60px 40px' }}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1, rotate: [0, 360] }}
            transition={{
              scale: SPRING_BOUNCE,
              opacity: { duration: 0.3 },
              rotate: { duration: 36, repeat: Infinity, ease: 'linear' },
            }}
          >
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <ellipse
                key={deg}
                cx="60"
                cy="28"
                rx="6.5"
                ry="10.5"
                transform={`rotate(${deg} 60 40)`}
                fill="#fcfdff"
                stroke="#091833"
                strokeWidth="2"
              />
            ))}
            <circle cx="60" cy="40" r="7.5" fill="#fd9966" stroke="#091833" strokeWidth="2.2" />
          </motion.g>
        )}
      </svg>
    </motion.button>
  );
};
