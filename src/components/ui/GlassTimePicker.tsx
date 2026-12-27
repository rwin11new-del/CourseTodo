import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clock } from '../icons';
import { focusRelativeToTrigger } from './focusOrder';

interface GlassTimePickerProps {
  value: string; // "HH:mm" or ""
  onChange: (value: string) => void;
  ariaLabel: string;
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

function parseTimeParts(value: string): { hour: string; minute: string; hasValue: boolean } {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (m) {
    return { hour: m[1], minute: m[2], hasValue: true };
  }
  return { hour: '09', minute: '00', hasValue: false };
}

export const GlassTimePicker: React.FC<GlassTimePickerProps> = ({
  value,
  onChange,
  ariaLabel,
  placeholder = '选择时间',
  disabled = false,
  allowClear = false,
  className = '',
  style,
}) => {
  const [open, setOpen] = useState(false);
  const parsed = useMemo(() => parseTimeParts(value), [value]);
  const [draftHour, setDraftHour] = useState(parsed.hour);
  const [draftMinute, setDraftMinute] = useState(parsed.minute);
  const [coords, setCoords] = useState<{ top: number; left: number; flipUp: boolean } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const hourColRef = useRef<HTMLDivElement>(null);
  const minColRef = useRef<HTMLDivElement>(null);

  const updateCoords = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popW = Math.min(188, Math.max(168, window.innerWidth - 24));
    const popH = Math.min(296, Math.max(220, window.innerHeight - 24));
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const flipUp = spaceBelow < popH && rect.top > popH;
    const maxLeft = Math.max(12, window.innerWidth - popW - 12);
    const left = Math.max(12, Math.min(rect.left, maxLeft));
    const rawTop = flipUp ? rect.top - popH - 6 : rect.bottom + 6;
    const top = Math.max(12, Math.min(rawTop, window.innerHeight - popH - 12));
    setCoords({ top, left, flipUp });
  };

  useLayoutEffect(() => {
    if (!open) return;
    setDraftHour(parsed.hour);
    setDraftMinute(parsed.minute);
    updateCoords();
  }, [open, parsed.hour, parsed.minute]);

  const hasCoords = coords !== null;
  useEffect(() => {
    if (!open || !hasCoords) return;
    const centerInCol = (col: HTMLDivElement | null, selector: string) => {
      if (!col) return;
      const btn = col.querySelector<HTMLButtonElement>(selector);
      if (!btn) return;
      col.scrollTop = Math.max(0, btn.offsetTop - col.clientHeight / 2 + btn.clientHeight / 2);
    };
    centerInCol(hourColRef.current, `[data-hour="${parsed.hour}"]`);
    centerInCol(minColRef.current, `[data-min="${parsed.minute}"]`);
  }, [open, hasCoords]);

  useEffect(() => {
    if (!open) return;
    const onResizeOrScroll = () => updateCoords();
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popRef.current?.contains(target)) return;
      const wasFocusedInside = Boolean(popRef.current?.contains(document.activeElement));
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

  const handleSelectHour = (h: string) => {
    setDraftHour(h);
    onChange(`${h}:${draftMinute}`);
  };

  const handleSelectMinute = (m: string, closeAfter = true) => {
    setDraftMinute(m);
    onChange(`${draftHour}:${m}`);
    if (closeAfter) {
      setOpen(false);
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  };

  const handleColumnKeyDown = (
    e: React.KeyboardEvent<HTMLDivElement>,
    kind: 'hour' | 'min'
  ) => {
    const list = kind === 'hour' ? HOURS : MINUTES;
    const current = kind === 'hour' ? draftHour : draftMinute;
    const idx = Math.max(0, list.indexOf(current));
    const colRef = kind === 'hour' ? hourColRef : minColRef;
    const otherRef = kind === 'hour' ? minColRef : hourColRef;
    const dataAttr = kind === 'hour' ? 'data-hour' : 'data-min';
    const otherAttr = kind === 'hour' ? 'data-min' : 'data-hour';
    const otherVal = kind === 'hour' ? draftMinute : draftHour;

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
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
        triggerRef.current?.focus();
      }
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const targetBtn = otherRef.current?.querySelector<HTMLButtonElement>(
        `[${otherAttr}="${otherVal}"]`
      );
      targetBtn?.focus();
      return;
    }

    let nextIdx: number | null = null;
    if (e.key === 'ArrowDown') nextIdx = (idx + 1) % list.length;
    else if (e.key === 'ArrowUp') nextIdx = (idx - 1 + list.length) % list.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = list.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const nextVal = list[nextIdx];
      if (kind === 'hour') {
        handleSelectHour(nextVal);
      } else {
        handleSelectMinute(nextVal, false);
      }
      requestAnimationFrame(() => {
        const nextBtn = colRef.current?.querySelector<HTMLButtonElement>(
          `[${dataAttr}="${nextVal}"]`
        );
        nextBtn?.scrollIntoView({ block: 'nearest' });
        nextBtn?.focus();
      });
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`glass-date-trigger glass-time-trigger tabular-nums ${open ? 'is-open' : ''} ${className}`}
        style={style}
        onClick={() => {
          if (!disabled) setOpen((v) => !v);
        }}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span
          className="glass-date-value"
          style={!parsed.hasValue ? { color: 'var(--ink-muted)', fontWeight: 400 } : undefined}
        >
          {parsed.hasValue ? `${parsed.hour}:${parsed.minute}` : placeholder}
        </span>
        <Clock size={15} className="glass-date-icon" aria-hidden="true" />
      </button>

      {open && coords
        ? createPortal(
            <div
              ref={popRef}
              role="dialog"
              aria-label={ariaLabel}
              className="glass-popover glass-timepicker-pop"
              style={{
                top: coords.top,
                left: coords.left,
                transformOrigin: coords.flipUp ? 'bottom left' : 'top left',
              }}
            >
              <div className="glass-tp-head" aria-hidden="true">
                <span>时</span>
                <span>分</span>
              </div>

              <div className="glass-tp-columns">
                <div
                  ref={hourColRef}
                  className="glass-tp-col scroll-contain"
                  role="listbox"
                  aria-label="小时"
                  onKeyDown={(e) => handleColumnKeyDown(e, 'hour')}
                >
                  {HOURS.map((h) => {
                    const selected = h === draftHour;
                    return (
                      <button
                        key={h}
                        type="button"
                        role="option"
                        data-hour={h}
                        aria-selected={selected}
                        tabIndex={selected ? 0 : -1}
                        className={`glass-tp-item tabular-nums ${selected ? 'is-selected' : ''}`}
                        onClick={() => handleSelectHour(h)}
                      >
                        {h}
                      </button>
                    );
                  })}
                </div>

                <div className="glass-tp-divider" aria-hidden="true" />

                <div
                  ref={minColRef}
                  className="glass-tp-col scroll-contain"
                  role="listbox"
                  aria-label="分钟"
                  onKeyDown={(e) => handleColumnKeyDown(e, 'min')}
                >
                  {MINUTES.map((m) => {
                    const selected = m === draftMinute;
                    return (
                      <button
                        key={m}
                        type="button"
                        role="option"
                        data-min={m}
                        aria-selected={selected}
                        tabIndex={selected ? 0 : -1}
                        className={`glass-tp-item tabular-nums ${selected ? 'is-selected' : ''}`}
                        onClick={() => handleSelectMinute(m, true)}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="glass-dp-footer glass-tp-footer">
                {allowClear && value ? (
                  <button
                    type="button"
                    className="glass-dp-link"
                    onClick={() => {
                      onChange('');
                      setOpen(false);
                      triggerRef.current?.focus();
                    }}
                  >
                    清除
                  </button>
                ) : (
                  <span className="glass-tp-preview tabular-nums">
                    {draftHour}:{draftMinute}
                  </span>
                )}
                <button
                  type="button"
                  className="glass-dp-link"
                  onClick={() => {
                    onChange(`${draftHour}:${draftMinute}`);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                >
                  确定
                </button>
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
};
