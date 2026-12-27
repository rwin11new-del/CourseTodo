import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from '../icons';
import { focusRelativeToTrigger } from './focusOrder';

export interface GlassSelectOption {
  value: string;
  label: string;
}

interface GlassSelectProps {
  options: GlassSelectOption[];
  value: string;
  onChange: (next: string) => void;
  ariaLabel: string;
  variant?: 'field' | 'pill';
  className?: string;
}

export const GlassSelect: React.FC<GlassSelectProps> = ({
  options,
  value,
  onChange,
  ariaLabel,
  variant = 'field',
  className = '',
}) => {
  const baseId = useId().replace(/:/g, '');
  const listboxId = `${baseId}-listbox`;
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(() =>
    Math.max(0, options.findIndex((o) => o.value === value))
  );
  const [coords, setCoords] = useState<{ top: number; left: number; width: number; flipUp: boolean } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value) ?? options[0];

  const updateCoords = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const maxAvailH = Math.max(120, window.innerHeight - 24);
    const menuEstHeight = Math.min(280, maxAvailH, options.length * 40 + 16);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const flipUp = spaceBelow < menuEstHeight && rect.top > menuEstHeight;
    const width = Math.min(
      window.innerWidth - 24,
      Math.max(rect.width, variant === 'pill' ? 172 : rect.width)
    );
    const maxLeft = Math.max(12, window.innerWidth - width - 12);
    const left = Math.max(12, Math.min(rect.left, maxLeft));
    const rawTop = flipUp ? rect.top - menuEstHeight - 6 : rect.bottom + 6;
    const top = Math.max(12, Math.min(rawTop, window.innerHeight - menuEstHeight - 12));
    setCoords({ top, left, width, flipUp });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updateCoords();
    setActiveIdx(Math.max(0, options.findIndex((o) => o.value === value)));
  }, [open, value, options.length]);

  useEffect(() => {
    if (!open) return;
    const onResizeOrScroll = () => updateCoords();
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      const wasFocusedInside = Boolean(menuRef.current?.contains(document.activeElement));
      setOpen(false);
      if (
        wasFocusedInside &&
        target instanceof HTMLElement &&
        !target.classList.contains('modal-backdrop')
      ) {
        requestAnimationFrame(() => {
          if (
            document.activeElement === document.body &&
            triggerRef.current &&
            document.contains(triggerRef.current)
          ) {
            triggerRef.current.focus();
          }
        });
      }
    };
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('resize', onResizeOrScroll);
    window.addEventListener('scroll', onResizeOrScroll, true);
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onGlobalKeyDown, true);
    return () => {
      window.removeEventListener('resize', onResizeOrScroll);
      window.removeEventListener('scroll', onResizeOrScroll, true);
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onGlobalKeyDown, true);
    };
  }, [open]);

  const hasCoords = coords !== null;
  useEffect(() => {
    if (open && hasCoords) {
      menuRef.current?.focus();
    }
  }, [open, hasCoords]);

  useEffect(() => {
    if (!open) return;
    const activeEl = document.getElementById(`${baseId}-opt-${activeIdx}`);
    activeEl?.scrollIntoView?.({ block: 'nearest' });
  }, [open, activeIdx, baseId]);

  const commitSelection = (nextVal: string) => {
    onChange(nextVal);
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setOpen(true);
    }
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % options.length);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (i - 1 + options.length) % options.length);
      return;
    }
    if (e.key === 'Home') {
      e.preventDefault();
      setActiveIdx(0);
      return;
    }
    if (e.key === 'End') {
      e.preventDefault();
      setActiveIdx(options.length - 1);
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const chosen = options[activeIdx];
      if (chosen) commitSelection(chosen.value);
      return;
    }
    if (e.key === 'Tab') {
      const direction: 1 | -1 = e.shiftKey ? -1 : 1;
      const moved = focusRelativeToTrigger(triggerRef.current, direction);
      setOpen(false);
      if (moved) {
        e.preventDefault();
        e.stopPropagation();
      } else {
        // Non-modal document boundary: restore focus to trigger and let browser Tab proceed
        triggerRef.current?.focus();
      }
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        className={`glass-select-trigger ${variant === 'pill' ? 'is-pill' : 'is-field'} ${open ? 'is-open' : ''} ${className}`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className="glass-select-value">{selected?.label ?? ''}</span>
        <ChevronDown
          size={variant === 'pill' ? 14 : 16}
          className={`glass-select-chevron ${open ? 'is-rotated' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && coords
        ? createPortal(
            <div
              ref={menuRef}
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel}
              aria-activedescendant={options[activeIdx] ? `${baseId}-opt-${activeIdx}` : undefined}
              tabIndex={-1}
              className="glass-popover glass-select-menu"
              style={{
                top: coords.top,
                left: coords.left,
                minWidth: coords.width,
                width: 'max-content',
                maxWidth: 'calc(100vw - 24px)',
                transformOrigin: coords.flipUp ? 'bottom center' : 'top center',
              }}
              onKeyDown={handleMenuKeyDown}
            >
              {options.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isActive = idx === activeIdx;
                return (
                  <div
                    key={opt.value}
                    id={`${baseId}-opt-${idx}`}
                    role="option"
                    aria-selected={isSelected}
                    className={`glass-select-option ${isSelected ? 'is-selected' : ''} ${isActive ? 'is-active' : ''}`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => commitSelection(opt.value)}
                  >
                    <span className="glass-select-option-label">{opt.label}</span>
                    <span className="glass-select-option-check" aria-hidden="true">
                      {isSelected ? <Check size={14} strokeWidth={2.4} /> : null}
                    </span>
                  </div>
                );
              })}
            </div>,
            document.body
          )
        : null}
    </>
  );
};
