import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight } from '../icons';
import { focusRelativeToTrigger } from './focusOrder';
import { WEEKDAY_SHORT, addDays, getMondayOfWeek, parseIsoDate, toIsoDate } from '../../data/schedule';

interface GlassDatePickerProps {
  value: string; // "YYYY-MM-DD" or ""
  onChange: (isoDate: string) => void;
  ariaLabel: string;
  placeholder?: string;
  allowClear?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

function formatDisplayDate(iso: string, placeholder = '选择日期'): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return placeholder;
  const [y, m, d] = iso.split('-');
  return `${y}/${m}/${d}`;
}

function shiftMonthClamped(iso: string, delta: number): Date {
  const current = parseIsoDate(iso);
  const firstOfTarget = new Date(current.getFullYear(), current.getMonth() + delta, 1);
  const maxDay = new Date(firstOfTarget.getFullYear(), firstOfTarget.getMonth() + 1, 0).getDate();
  return new Date(firstOfTarget.getFullYear(), firstOfTarget.getMonth(), Math.min(current.getDate(), maxDay));
}

export const GlassDatePicker: React.FC<GlassDatePickerProps> = ({
  value,
  onChange,
  ariaLabel,
  placeholder = '选择日期',
  allowClear = false,
  className = '',
  style,
}) => {
  const [open, setOpen] = useState(false);
  const selectedDate = useMemo(() => (value ? parseIsoDate(value) : new Date()), [value]);
  const [viewMonth, setViewMonth] = useState<Date>(
    () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1)
  );
  const [focusedIso, setFocusedIso] = useState<string>(value || toIsoDate(new Date()));
  const [coords, setCoords] = useState<{ top: number; left: number; flipUp: boolean } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const todayIso = toIsoDate(new Date());

  const monthCells = useMemo(() => {
    const first = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
    const start = getMondayOfWeek(first);
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [viewMonth]);

  const updateCoords = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popW = Math.min(286, Math.max(220, window.innerWidth - 24));
    const popH = Math.min(336, Math.max(200, window.innerHeight - 24));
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
    const base = value ? parseIsoDate(value) : new Date();
    setViewMonth(new Date(base.getFullYear(), base.getMonth(), 1));
    setFocusedIso(toIsoDate(base));
    updateCoords();
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    const onResizeOrScroll = () => updateCoords();
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || dialogRef.current?.contains(target)) return;
      const wasFocusedInside = Boolean(dialogRef.current?.contains(document.activeElement));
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

  useEffect(() => {
    if (!open) return;
    const el = dialogRef.current?.querySelector<HTMLButtonElement>(`[data-iso="${focusedIso}"]`);
    el?.focus();
  }, [open, focusedIso, viewMonth]);

  const commitDate = (iso: string) => {
    onChange(iso);
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  const shiftMonth = (delta: number, syncFocus = false) => {
    if (syncFocus) {
      const nextDate = shiftMonthClamped(focusedIso, delta);
      setViewMonth(new Date(nextDate.getFullYear(), nextDate.getMonth(), 1));
      setFocusedIso(toIsoDate(nextDate));
      return;
    }
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const moveFocusByDays = (days: number) => {
    const next = addDays(parseIsoDate(focusedIso), days);
    const nextIso = toIsoDate(next);
    setFocusedIso(nextIso);
    if (next.getMonth() !== viewMonth.getMonth() || next.getFullYear() !== viewMonth.getFullYear()) {
      setViewMonth(new Date(next.getFullYear(), next.getMonth(), 1));
    }
  };

  const handleGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      moveFocusByDays(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      moveFocusByDays(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveFocusByDays(-7);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveFocusByDays(7);
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      shiftMonth(-1, true);
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      shiftMonth(1, true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setFocusedIso(toIsoDate(new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1)));
    } else if (e.key === 'End') {
      e.preventDefault();
      setFocusedIso(toIsoDate(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 0)));
    } else if (e.key === 'Tab') {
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
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`glass-date-trigger tabular-nums ${open ? 'is-open' : ''} ${className}`}
        style={style}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className="glass-date-value" style={!value ? { color: 'var(--ink-muted)' } : undefined}>
          {formatDisplayDate(value, placeholder)}
        </span>
        <Calendar size={16} className="glass-date-icon" aria-hidden="true" />
      </button>

      {open && coords
        ? createPortal(
            <div
              ref={dialogRef}
              role="dialog"
              aria-label={ariaLabel}
              className="glass-popover glass-datepicker-pop"
              style={{
                top: coords.top,
                left: coords.left,
                transformOrigin: coords.flipUp ? 'bottom left' : 'top left',
              }}
              onKeyDown={handleGridKeyDown}
            >
              <div className="glass-dp-header">
                <span className="glass-dp-month tabular-nums">
                  {viewMonth.getFullYear()} 年 {viewMonth.getMonth() + 1} 月
                </span>
                <div className="glass-dp-nav">
                  <button
                    type="button"
                    className="glass-dp-nav-btn"
                    aria-label="上个月"
                    onClick={() => shiftMonth(-1)}
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    type="button"
                    className="glass-dp-nav-btn"
                    aria-label="下个月"
                    onClick={() => shiftMonth(1)}
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>

              <div className="glass-dp-weekdays" aria-hidden="true">
                {WEEKDAY_SHORT.map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </div>

              <div className="glass-dp-grid" role="grid" aria-label={`${viewMonth.getFullYear()} 年 ${viewMonth.getMonth() + 1} 月`}>
                {Array.from({ length: 6 }, (_, weekIdx) => (
                  <div key={weekIdx} role="row" style={{ display: 'contents' }}>
                    {monthCells.slice(weekIdx * 7, weekIdx * 7 + 7).map((d) => {
                      const iso = toIsoDate(d);
                      const inMonth = d.getMonth() === viewMonth.getMonth();
                      const isSelected = iso === value;
                      const isToday = iso === todayIso;
                      const isFocused = iso === focusedIso;
                      return (
                        <div key={iso} role="gridcell" aria-selected={isSelected} style={{ display: 'contents' }}>
                          <button
                            type="button"
                            data-iso={iso}
                            tabIndex={isFocused ? 0 : -1}
                            aria-label={iso}
                            aria-current={isToday ? 'date' : undefined}
                            className={`glass-dp-day tabular-nums ${inMonth ? '' : 'is-outside'} ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}`}
                            onClick={() => commitDate(iso)}
                          >
                            {d.getDate()}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>

              <div className="glass-dp-footer">
                <button
                  type="button"
                  className="glass-dp-link"
                  onClick={() => commitDate(todayIso)}
                >
                  今天
                </button>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {allowClear && value ? (
                    <button
                      type="button"
                      className="glass-dp-link"
                      aria-label={`清除${ariaLabel}`}
                      onClick={() => {
                        onChange('');
                        setOpen(false);
                        triggerRef.current?.focus();
                      }}
                    >
                      清除
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="glass-dp-link"
                    onClick={() => {
                      setOpen(false);
                      triggerRef.current?.focus();
                    }}
                  >
                    关闭
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
};
