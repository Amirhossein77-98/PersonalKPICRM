import React, { useEffect, useRef, useState } from 'react';

interface AMSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  compact?: boolean;
}

/**
 * AMDesignPro two-part droplet-tail switch (`am-switch`).
 * Preserves the short trailing thumb tail that stretches slightly while moving
 * and merges cleanly into the primary thumb at rest.
 */
export const AMSwitch: React.FC<AMSwitchProps> = ({
  checked,
  onChange,
  label,
  compact = false,
}) => {
  const [traveling, setTraveling] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleToggle = () => {
    setTraveling(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setTraveling(false), 300);
    onChange(!checked);
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={handleToggle}
      className={`am-press inline-flex items-center justify-between gap-3 rounded-full min-h-[44px] cursor-pointer ${
        compact ? 'px-1.5 py-0.5' : 'px-2 py-1'
      }`}
    >
      <span className={`${compact ? 'text-xs font-bold' : 'text-sm font-medium'} text-ink whitespace-nowrap`}>
        {label}
      </span>
      <span
        className="am-switch-track"
        data-checked={checked ? 'true' : 'false'}
        data-traveling={traveling ? 'true' : 'false'}
        aria-hidden="true"
      >
        <i className="am-switch-tail" />
        <i className="am-switch-thumb" />
      </span>
    </button>
  );
};
