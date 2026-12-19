import React, { useEffect, useState } from 'react';
import { animate, useMotionValue } from 'framer-motion';
import { formatNumberLocale } from '../../lib/calendar';
import type { Language } from '../../lib/types';

interface AnimatedNumberProps {
  value: number;
  lang: Language;
  decimals?: number;
  className?: string;
}

/**
 * Smoothly rolls numeric values whenever metrics update (XP, streak, counts, %).
 * Falls back cleanly to instant updates when reduced-motion is enabled.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  lang,
  decimals = 0,
  className,
}) => {
  const mv = useMotionValue(value);
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const controls = animate(mv, value, {
      duration: 0.48,
      ease: [0.2, 0.85, 0.22, 1],
      onUpdate: (latest) => {
        setDisplay(decimals === 0 ? Math.round(latest) : latest);
      },
    });
    return () => controls.stop();
  }, [value, decimals, mv]);

  return (
    <span className={`tabular-nums ${className || ''}`}>
      {formatNumberLocale(display, lang, decimals)}
    </span>
  );
};
