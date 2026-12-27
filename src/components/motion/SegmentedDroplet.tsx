import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { SPRING_DROPLET } from './springs';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedDropletProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
}

/**
 * Rule 5: Water droplet surface-tension segmented control.
 * Volume-conserving horizontal stretch / vertical squash during spring travel.
 */
export function SegmentedDroplet<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: SegmentedDropletProps<T>): React.ReactElement {
  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const [stretching, setStretching] = useState(false);

  const count = Math.max(1, options.length);
  const thumbWidthPct = 100 / count;

  const handleSelect = (next: T) => {
    if (next === value) return;
    setStretching(true);
    onChange(next);
    window.setTimeout(() => setStretching(false), 180);
  };

  return (
    <div
      className="segmented-droplet"
      role="tablist"
      aria-label={ariaLabel}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      <motion.div
        className="segmented-droplet-thumb"
        aria-hidden="true"
        initial={false}
        animate={{
          left: `calc(${activeIndex * thumbWidthPct}% + 4px)`,
          width: `calc(${thumbWidthPct}% - 8px)`,
          scaleX: stretching ? 1.09 : 1,
          scaleY: stretching ? 0.94 : 1,
        }}
        transition={SPRING_DROPLET}
      />
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            className={`segmented-droplet-btn ${active ? 'is-active' : ''}`}
            onClick={() => handleSelect(opt.value)}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
