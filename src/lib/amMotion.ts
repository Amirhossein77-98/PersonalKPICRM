/**
 * Signature AMDesignPro organic wave theme transition.
 * Adapted directly from AMDesignPro's core.js `revealTheme`.
 * Expands a single 96-vertex wave contour from the clicked control,
 * falling back cleanly when View Transitions or reduced-motion apply.
 */
let activeTransition: { skipTransition?: () => void } | null = null;

function isReducedMotion(): boolean {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  } catch {
    return false;
  }
}

export function revealTheme(
  triggerEl: HTMLElement | null | undefined,
  apply: () => void,
  nextIsDark: boolean
): void {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => {
      ready: Promise<void>;
      finished: Promise<void>;
      skipTransition?: () => void;
    };
  };

  activeTransition?.skipTransition?.();

  if (!triggerEl || isReducedMotion() || typeof doc.startViewTransition !== 'function') {
    apply();
    return;
  }

  const box = triggerEl.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const html = document.documentElement;
  html.classList.add('ad-reveal');

  const transition = doc.startViewTransition(apply);
  activeTransition = transition;

  transition.ready
    .then(() => {
      if (activeTransition !== transition || isReducedMotion()) return;
      const polarity = nextIsDark ? 1 : -1;

      const contour = (t: number, edge = false) => {
        const phase = polarity * t;
        const points = Array.from({ length: 96 }, (_, i) => {
          const a = (i * Math.PI) / 48;
          const wave =
            0.16 * Math.sin(5 * a + 4 * phase) +
            0.07 * Math.cos(9 * a - 3 * phase) +
            0.04 * Math.sin(17 * a + 7 * phase) +
            0.014 * Math.cos(31 * a - 8 * phase);
          const r = radius * 1.04 * t * (1 + wave * Math.sin(Math.PI * t)) + (edge ? 4 * Math.sin(Math.PI * t) : 0);
          return `${(x + r * Math.cos(a)).toFixed(1)}px ${(y + r * Math.sin(a)).toFixed(1)}px`;
        });
        if (edge) {
          return `polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${points.join(',')},${points[0]})`;
        }
        return `polygon(${points.join(',')})`;
      };

      const frames = [0, 0.07, 0.14, 0.22, 0.32, 0.44, 0.59, 0.76, 0.9, 1];
      const sweep = (oldLayer: boolean) => {
        html.animate(
          { clipPath: frames.map((t) => contour(t, oldLayer)) },
          {
            duration: 590,
            easing: 'cubic-bezier(.35,.1,.16,1)',
            pseudoElement: oldLayer ? '::view-transition-old(root)' : '::view-transition-new(root)',
          } as KeyframeAnimationOptions
        );
      };

      sweep(false);
      if (CSS.supports?.('clip-path', 'polygon(evenodd,0 0,0 100%,100% 0)')) {
        sweep(true);
      }
    })
    .catch(() => {
      // Ignore aborted transitions
    });

  transition.finished
    .finally(() => {
      if (activeTransition === transition) {
        html.classList.remove('ad-reveal');
        activeTransition = null;
      }
    })
    .catch(() => undefined);
}

/** Shared AMDesignPro tactile spring physics presets */
export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 30,
  mass: 0.72,
};

export const SPRING_BOUNCE = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 20,
  mass: 0.65,
};

export const SPRING_SETTLE = {
  duration: 0.28,
  ease: [0.2, 0.85, 0.22, 1] as [number, number, number, number],
};

/** Subtle mobile haptic pulse; silently ignored when unsupported or reduced-motion */
export function hapticTick(pattern: number | number[] = 12): void {
  if (isReducedMotion()) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore blocked vibration calls
  }
}

