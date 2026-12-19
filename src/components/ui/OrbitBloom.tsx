import React from 'react';
import { motion } from 'framer-motion';

interface OrbitBloomProps {
  /** Progress percentage 0..100 */
  pct: number;
  size?: number;
}

/**
 * AMDesignPro Botanical Progress Artwork (art-direction.md §B):
 *   0%      -> Resting seed below the horizon sun
 *   1–49%   -> Seedling stem rises gently
 *   50–99%  -> Two curved leaves open softly (~12° rotation)
 *   100%    -> Full coral-peach bloom settles once
 *
 * Uses three flat fills and one crisp structural stroke so the contour
 * stays legible even at 48px. Decorative only — numbers sit beside it.
 */
export const OrbitBloom: React.FC<OrbitBloomProps> = ({ pct, size = 124 }) => {
  const clamped = Math.max(0, Math.min(100, pct));
  const stage: 0 | 1 | 2 | 3 =
    clamped >= 100 ? 3 : clamped >= 50 ? 2 : clamped > 0 ? 1 : 0;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className="shrink-0 overflow-visible"
    >
      {/* Horizon sun (warm peach flat fill) */}
      <motion.circle
        cx="60"
        cy={stage === 0 ? 74 : stage === 1 ? 66 : 56}
        r={stage === 3 ? 28 : 22}
        fill="#fd9966"
        opacity={stage === 3 ? 0.92 : 0.72}
        animate={{
          cy: stage === 0 ? 74 : stage === 1 ? 66 : 56,
          r: stage === 3 ? 28 : 22,
        }}
        transition={{ duration: 0.38, ease: [0.2, 0.85, 0.22, 1] }}
      />

      {/* Soft ground mound (deep cobalt flat fill) */}
      <path
        d="M16 94C28 79 92 79 104 94C104 99 98 103 60 103C22 103 16 99 16 94Z"
        fill="#255199"
      />

      {/* Structural stem (rises once per stage change) */}
      {stage >= 1 && (
        <motion.path
          d={stage === 1 ? 'M60 88Q60 72 60 62' : 'M60 88Q59 64 60 44'}
          stroke="#dbeafe"
          strokeWidth="5"
          strokeLinecap="round"
          initial={{ pathLength: 0.35, y: 4 }}
          animate={{ pathLength: 1, y: 0 }}
          transition={{ duration: 0.32, ease: [0.2, 0.85, 0.22, 1] }}
        />
      )}

      {/* Stage 0: Resting seed */}
      {stage === 0 && (
        <ellipse
          cx="60"
          cy="86"
          rx="11"
          ry="7.5"
          transform="rotate(-18 60 86)"
          fill="#dbeafe"
          stroke="#091833"
          strokeWidth="3"
        />
      )}

      {/* Stage 1+: Left curved petal/leaf */}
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
          initial={{ rotate: -12 }}
          animate={{ rotate: 0 }}
          transition={{ duration: 0.26, ease: [0.2, 0.85, 0.22, 1] }}
        />
      )}

      {/* Stage 2+: Right curved petal/leaf */}
      {stage >= 2 && (
        <motion.path
          d="M60 66Q82 62 90 44Q68 42 60 66Z"
          fill="#7cc4ff"
          stroke="#091833"
          strokeWidth="2.5"
          strokeLinejoin="round"
          style={{ transformOrigin: '60px 66px' }}
          initial={{ rotate: 12 }}
          animate={{ rotate: 0 }}
          transition={{ duration: 0.26, ease: [0.2, 0.85, 0.22, 1] }}
        />
      )}

      {/* Stage 3: Settled Bloom (coral center + porcelain petals) */}
      {stage === 3 && (
        <motion.g
          style={{ transformOrigin: '60px 40px' }}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.34, ease: [0.2, 1.32, 0.34, 1] }}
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
  );
};
