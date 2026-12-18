import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Compass,
  GraduationCap,
  HeartPulse,
  Home,
  Layers,
  Receipt,
  Target,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { Language, PacingStatus } from '../../lib/types';

export const CategoryIcon: React.FC<{ name: string; className?: string; color?: string }> = ({
  name,
  className = 'h-4 w-4',
  color,
}) => {
  const style = color ? { color } : undefined;
  switch (name) {
    case 'Wallet': return <Wallet className={className} style={style} />;
    case 'Receipt': return <Receipt className={className} style={style} />;
    case 'Briefcase': return <Briefcase className={className} style={style} />;
    case 'Layers': return <Layers className={className} style={style} />;
    case 'GraduationCap': return <GraduationCap className={className} style={style} />;
    case 'HeartPulse': return <HeartPulse className={className} style={style} />;
    case 'Users': return <Users className={className} style={style} />;
    case 'TrendingUp': return <TrendingUp className={className} style={style} />;
    case 'BookOpen': return <BookOpen className={className} style={style} />;
    case 'Compass': return <Compass className={className} style={style} />;
    case 'Home': return <Home className={className} style={style} />;
    default: return <Target className={className} style={style} />;
  }
};

export const BrandMark: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <circle
      cx="32"
      cy="32"
      r="25"
      stroke="currentColor"
      strokeWidth="4"
      strokeDasharray="88 38"
      strokeLinecap="round"
      className="text-accent opacity-80"
      transform="rotate(-110 32 32)"
    />
    <circle
      cx="32"
      cy="32"
      r="16"
      stroke="currentColor"
      strokeWidth="3.5"
      className="text-accent"
    />
    <path d="M27 32L40 25L33 38L31.5 32.5L27 32Z" fill="currentColor" className="text-accent" />
  </svg>
);

export const ProgressRing: React.FC<{
  value: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  children?: React.ReactNode;
}> = ({ value, size = 64, strokeWidth = 6, color = 'var(--accent-main)', children }) => {
  const clamped = Math.max(0, Math.min(100, value));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ - (clamped / 100) * circ;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      {children && <div className="absolute inset-0 flex items-center justify-center">{children}</div>}
    </div>
  );
};

export const PacingLabel: React.FC<{
  status: PacingStatus;
  label: string;
}> = ({ status, label }) => {
  const colorClass =
    status === 'ahead' || status === 'completed'
      ? 'text-emerald-600 dark:text-emerald-400'
      : status === 'ontrack'
        ? 'text-sky-600 dark:text-sky-400'
        : status === 'attention'
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-rose-600 dark:text-rose-400';

  const Icon =
    status === 'ahead' || status === 'completed'
      ? CheckCircle2
      : status === 'attention' || status === 'behind'
        ? AlertTriangle
        : TrendingUp;

  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${colorClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
};

export const SheetModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  dir?: 'rtl' | 'ltr';
}> = ({ open, onClose, title, children, footer, dir = 'rtl' }) => {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
            aria-hidden="true"
          />
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            dir={dir}
            className="relative z-10 flex w-full max-h-[90dvh] md:max-h-full md:h-full md:max-w-lg flex-col rounded-t-3xl md:rounded-none glass-sheet border-t md:border-t-0 md:border-s border-line overflow-hidden"
          >
            <div className="md:hidden pt-3 pb-1 flex justify-center">
              <div className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-600" />
            </div>
            <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-line shrink-0">
              <h2 className="text-base font-semibold text-ink truncate">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-ink-secondary hover:bg-elevated transition-colors"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
            {footer && (
              <div className="px-5 py-3.5 border-t border-line bg-surface shrink-0 pb-safe">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, description, confirmLabel, cancelLabel, onConfirm, onCancel }) => (
  <AnimatePresence>
    {open && (
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onCancel}
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
        />
        <motion.div
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.96, opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 w-full max-w-sm rounded-2xl surface-card p-6 shadow-xl"
        >
          <h3 className="text-base font-semibold text-ink">{title}</h3>
          <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{description}</p>
          <div className="mt-5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium text-ink-secondary hover:bg-elevated transition-colors"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium bg-rose-600 text-white hover:bg-rose-700 transition-colors"
            >
              {confirmLabel}
            </button>
          </div>
        </motion.div>
      </div>
    )}
  </AnimatePresence>
);

export const SkeletonList: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="space-y-3" aria-busy="true">
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className="h-20 rounded-2xl surface-card p-4 animate-pulse flex items-center gap-4"
      >
        <div className="h-11 w-11 rounded-full bg-elevated shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-2/5 rounded bg-elevated" />
          <div className="h-3 w-3/5 rounded bg-elevated" />
        </div>
      </div>
    ))}
  </div>
);

export const ToastStack: React.FC<{
  toasts: Array<{ id: string; text: string; tone: 'success' | 'info' | 'error' }>;
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => (
  <div className="fixed top-16 inset-x-4 md:inset-x-auto md:end-6 z-[70] flex flex-col gap-2 pointer-events-none">
    <AnimatePresence>
      {toasts.map((toast) => (
        <motion.button
          key={toast.id}
          type="button"
          onClick={() => onDismiss(toast.id)}
          initial={{ y: -10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -10, opacity: 0 }}
          transition={{ duration: 0.16 }}
          className={`pointer-events-auto self-center md:self-end rounded-xl px-4 py-2.5 text-sm font-medium shadow-lg border transition-colors ${
            toast.tone === 'error'
              ? 'bg-rose-600 text-white border-rose-500'
              : toast.tone === 'info'
                ? 'bg-surface text-ink border-line'
                : 'bg-emerald-600 text-white border-emerald-500'
          }`}
        >
          {toast.text}
        </motion.button>
      ))}
    </AnimatePresence>
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  primaryLabel?: string;
  onPrimary?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  lang?: Language;
}> = ({ title, description, primaryLabel, onPrimary, secondaryLabel, onSecondary }) => (
  <div className="rounded-3xl surface-card p-8 text-center flex flex-col items-center">
    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
      <BrandMark size={30} />
    </div>
    <h3 className="text-lg font-semibold text-ink">{title}</h3>
    <p className="mt-2 max-w-md text-sm text-ink-secondary leading-relaxed">{description}</p>
    {(primaryLabel || secondaryLabel) && (
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {primaryLabel && onPrimary && (
          <button
            type="button"
            onClick={onPrimary}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-accent text-on-accent text-sm font-semibold hover:bg-accent-hover transition-colors whitespace-nowrap"
          >
            {primaryLabel}
          </button>
        )}
        {secondaryLabel && onSecondary && (
          <button
            type="button"
            onClick={onSecondary}
            className="min-h-[44px] px-5 py-2.5 rounded-xl border border-line bg-surface text-ink text-sm font-medium hover:bg-elevated transition-colors whitespace-nowrap"
          >
            {secondaryLabel}
          </button>
        )}
      </div>
    )}
  </div>
);

interface EBState {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, EBState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): EBState {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh flex items-center justify-center p-6 bg-canvas text-ink">
          <div className="max-w-md w-full rounded-3xl surface-card p-6 text-center">
            <AlertTriangle className="h-8 w-8 text-amber-500 mx-auto mb-3" />
            <h1 className="text-lg font-semibold">Something went wrong</h1>
            <p className="mt-2 text-xs text-ink-secondary font-mono break-words line-clamp-4">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl bg-accent text-on-accent text-sm font-semibold"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
