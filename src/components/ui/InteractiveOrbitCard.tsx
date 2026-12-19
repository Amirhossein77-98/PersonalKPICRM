import React, { useRef } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring } from 'framer-motion';

interface InteractiveOrbitCardProps {
  className?: string;
  children: React.ReactNode;
}

/**
 * AMDesignPro Liquid Orbit Hero with pointer-reactive soft spotlight sheen.
 * GPU-composited radial glow that follows cursor or touch smoothly with springs.
 */
export const InteractiveOrbitCard: React.FC<InteractiveOrbitCardProps> = ({
  className = '',
  children,
}) => {
  const ref = useRef<HTMLElement | null>(null);
  const rawX = useMotionValue(50);
  const rawY = useMotionValue(35);
  const opacity = useMotionValue(0);

  const springX = useSpring(rawX, { stiffness: 180, damping: 24 });
  const springY = useSpring(rawY, { stiffness: 180, damping: 24 });
  const springOpacity = useSpring(opacity, { stiffness: 200, damping: 28 });

  const spotlight = useMotionTemplate`radial-gradient(420px circle at ${springX}% ${springY}%, rgba(124, 196, 255, 0.26), rgba(253, 153, 102, 0.08) 45%, transparent 72%)`;

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    rawX.set(((e.clientX - rect.left) / rect.width) * 100);
    rawY.set(((e.clientY - rect.top) / rect.height) * 100);
    opacity.set(1);
  };

  const handlePointerLeave = () => {
    opacity.set(0);
  };

  return (
    <motion.section
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      initial={{ opacity: 0, y: 12, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.36, ease: [0.2, 0.85, 0.22, 1] }}
      className={`am-orbit-hero ${className}`}
    >
      {/* Pointer-tracking luminous glass spotlight */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          backgroundImage: spotlight,
          opacity: springOpacity,
        }}
      />
      <div className="relative z-10">{children}</div>
    </motion.section>
  );
};
