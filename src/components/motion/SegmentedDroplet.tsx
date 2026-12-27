import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
 * Measures exact button offsetLeft / offsetWidth inside a zero-padding inner
 * track so the thumb center aligns to the button text center with 0px offset
 * at every stop (including first and last endpoints).
 */
export function SegmentedDroplet<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: SegmentedDropletProps<T>): React.ReactElement {
  const trackRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [thumb, setThumb] = useState<{ x: number; w: number } | null>(null);
  const [stretching, setStretching] = useState(false);

  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const count = Math.max(1, options.length);

  const measure = useCallback(() => {
    const btn = btnRefs.current[activeIndex];
    if (!btn) return;
    setThumb({
      x: btn.offsetLeft,
      w: btn.offsetWidth,
    });
  }, [activeIndex]);

  useLayoutEffect(() => {
    measure();
  }, [measure, options.length]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let active = true;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measure()) : null;
    ro?.observe(track);
    window.addEventListener('resize', measure);
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active) measure();
      });
    }
    return () => {
      active = false;
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measure]);

  const handleSelect = (next: T) => {
    if (next === value) return;
    setStretching(true);
    onChange(next);
    window.setTimeout(() => setStretching(false), 180);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIdx = (activeIndex + 1) % count;
    } else if (e.key === 'ArrowLeft') {
      nextIdx = (activeIndex - 1 + count) % count;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = count - 1;
    }
    if (nextIdx === null) return;
    e.preventDefault();
    const targetIdx = nextIdx;
    handleSelect(options[targetIdx].value);
    btnRefs.current[targetIdx]?.focus();
  };

  return (
    <div
      className="segmented-droplet"
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
    >
      <div
        ref={trackRef}
        className="segmented-droplet-track"
        style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
      >
        {thumb ? (
          <motion.div
            className="segmented-droplet-thumb"
            aria-hidden="true"
            initial={false}
            animate={{
              x: thumb.x,
              width: thumb.w,
              scaleX: stretching ? 1.08 : 1,
              scaleY: stretching ? 0.94 : 1,
            }}
            transition={SPRING_DROPLET}
          />
        ) : null}
        {options.map((opt, idx) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              ref={(el) => {
                btnRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              className={`segmented-droplet-btn ${active ? 'is-active' : ''}`}
              onClick={() => handleSelect(opt.value)}
            >
              <span className="segmented-droplet-label">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
