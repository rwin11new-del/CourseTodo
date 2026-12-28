import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from '../icons';

interface InPlaceModalProps {
  open: boolean;
  title: string;
  anchorRect?: DOMRect | null;
  sourceEl?: HTMLElement | null;
  fallbackFocusRef?: React.RefObject<HTMLElement | null>;
  wide?: boolean;
  smoothExpand?: boolean;
  className?: string;
  onClose: () => void;
  children: React.ReactNode;
}

const SMOOTH_EXPAND_MS = 380;
const SMOOTH_CLOSE_FALLBACK_MS = 700;
const SMOOTH_COLLAPSE_EASING = 'cubic-bezier(0.7, 0, 0.75, 0.4)';
const SMOOTH_SHELL_COLLAPSE = `transform ${SMOOTH_EXPAND_MS}ms ${SMOOTH_COLLAPSE_EASING}, opacity ${SMOOTH_EXPAND_MS}ms ${SMOOTH_COLLAPSE_EASING}`;

/**
 * Returns the shell's layout box without its current CSS transform applied.
 * The expand transition scales/translates the shell about its top-left corner,
 * so this lets the close path measure the fully expanded box even if the close
 * starts while the expand animation is still in flight.
 */
const getLayoutRect = (el: HTMLElement): DOMRect => {
  const rect = el.getBoundingClientRect();
  const raw = window.getComputedStyle(el).transform;
  if (!raw || raw === 'none') return rect;
  try {
    const matrix = new DOMMatrixReadOnly(raw);
    if (Math.abs(matrix.a) > 1e-4 && Math.abs(matrix.d) > 1e-4) {
      return new DOMRect(
        rect.left - matrix.e,
        rect.top - matrix.f,
        rect.width / Math.abs(matrix.a),
        rect.height / Math.abs(matrix.d)
      );
    }
  } catch {
    // Fall back to the transformed rect when DOMMatrixReadOnly is unavailable.
  }
  return rect;
};

export const InPlaceModal: React.FC<InPlaceModalProps> = ({
  open,
  title,
  anchorRect,
  sourceEl,
  fallbackFocusRef,
  wide = false,
  smoothExpand = false,
  className = '',
  onClose,
  children,
}) => {
  const [rendered, setRendered] = useState(open);
  const [isOpenVisual, setIsOpenVisual] = useState(false);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const hiddenSourceElRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const lastChildrenRef = useRef<React.ReactNode>(children);
  const lastTitleRef = useRef(title);
  const shellTransitionEndRef = useRef<((e: TransitionEvent) => void) | null>(null);

  // Keep the last open content/title so the symmetric close animation can fade
  // the real detail content back out instead of snapping to an empty shell.
  if (open) {
    lastChildrenRef.current = children;
    lastTitleRef.current = title;
  }

  const revealHiddenSource = () => {
    hiddenSourceElRef.current?.classList.remove(
      'source-row-ghost-out',
      'source-row-smooth-out',
      'source-row-smooth-in'
    );
    hiddenSourceElRef.current = null;
  };

  const getFocusable = (): HTMLElement[] => {
    const shell = shellRef.current;
    if (!shell) return [];
    const selector =
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.from(shell.querySelectorAll<HTMLElement>(selector)).filter(
      (el) => el.getAttribute('aria-hidden') !== 'true' && el.getClientRects().length > 0
    );
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement as HTMLElement | null;
      const target = e.target as HTMLElement | null;
      // Let open portaled popovers (GlassSelect / GlassDatePicker) own their Escape / Tab
      if (e.defaultPrevented || active?.closest('.glass-popover') || target?.closest('.glass-popover')) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'Tab') {
        const focusables = getFocusable();
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const currentIndex = active ? focusables.indexOf(active) : -1;

        if (e.shiftKey) {
          if (currentIndex <= 0) {
            e.preventDefault();
            last.focus();
          }
        } else if (currentIndex === -1 || currentIndex === focusables.length - 1) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useLayoutEffect(() => {
    if (open && !wasOpenRef.current) {
      wasOpenRef.current = true;
      lastFocusedRef.current =
        sourceEl && document.contains(sourceEl)
          ? sourceEl
          : (document.activeElement as HTMLElement | null);
    } else if (!open && wasOpenRef.current) {
      wasOpenRef.current = false;
    }

    if (open) {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      setRendered(true);
    } else if (rendered) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const shell = shellRef.current;
      const targetRect = anchorRect ?? sourceEl?.getBoundingClientRect() ?? null;

      setIsOpenVisual(false);

      let settled = false;
      const finishClose = () => {
        if (settled) return;
        settled = true;
        revealHiddenSource();
        setRendered(false);
        const restoreEl = lastFocusedRef.current;
        if (restoreEl && document.contains(restoreEl)) {
          restoreEl.focus();
        } else if (fallbackFocusRef?.current && document.contains(fallbackFocusRef.current)) {
          fallbackFocusRef.current.focus();
        }
        if (closeTimerRef.current) {
          window.clearTimeout(closeTimerRef.current);
          closeTimerRef.current = null;
        }
        if (shell && shellTransitionEndRef.current) {
          shell.removeEventListener('transitionend', shellTransitionEndRef.current);
          shellTransitionEndRef.current = null;
        }
      };

      let closeDelay = reduced ? 100 : 205;
      if (shell && !reduced) {
        if (smoothExpand) {
          // Exact reverse of the expand path: same 380ms duration, reversed
          // easing curve, and matching scale/translate/opacity (1 -> 0) endpoints.
          // Crossfade the source card back in over the exact same 380ms curve so
          // the slot is never a blank hole and unmount produces zero pop.
          const hiddenEl = hiddenSourceElRef.current;
          if (hiddenEl && document.contains(hiddenEl)) {
            hiddenEl.classList.remove('source-row-ghost-out', 'source-row-smooth-out');
            hiddenEl.classList.add('source-row-smooth-in');
          }
          const base = getLayoutRect(shell);
          shell.style.transition = SMOOTH_SHELL_COLLAPSE;
          if (targetRect) {
            const dx = targetRect.left - base.left;
            const dy = targetRect.top - base.top;
            const sx = Math.max(0.18, targetRect.width / Math.max(1, base.width));
            const sy = Math.max(0.18, targetRect.height / Math.max(1, base.height));
            shell.style.transformOrigin = 'top left';
            shell.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
            shell.style.opacity = '0';
          } else {
            shell.style.transformOrigin = 'center center';
            shell.style.transform = 'scale(0.94)';
            shell.style.opacity = '0';
          }
          const onTransitionEnd = (e: TransitionEvent) => {
            if (e.target !== shell || e.propertyName !== 'transform') return;
            finishClose();
          };
          shellTransitionEndRef.current = onTransitionEnd;
          shell.addEventListener('transitionend', onTransitionEnd);
          closeDelay = SMOOTH_CLOSE_FALLBACK_MS;
        } else if (targetRect) {
          const to = shell.getBoundingClientRect();
          const dx = targetRect.left - to.left;
          const dy = targetRect.top - to.top;
          const sx = Math.max(0.18, targetRect.width / Math.max(1, to.width));
          const sy = Math.max(0.18, targetRect.height / Math.max(1, to.height));
          shell.style.transformOrigin = 'top left';
          shell.style.transition = 'transform 200ms cubic-bezier(0.32, 0, 0.22, 1), opacity 180ms ease';
          shell.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
          shell.style.opacity = '0.2';
        } else {
          shell.style.transformOrigin = 'center center';
          shell.style.transition = 'transform 180ms cubic-bezier(0.32, 0, 0.22, 1), opacity 160ms ease';
          shell.style.transform = 'scale(0.95)';
          shell.style.opacity = '0';
        }
      }

      closeTimerRef.current = window.setTimeout(finishClose, closeDelay);
    }
    return () => {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      const shell = shellRef.current;
      if (shell && shellTransitionEndRef.current) {
        shell.removeEventListener('transitionend', shellTransitionEndRef.current);
        shellTransitionEndRef.current = null;
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open || !rendered) return;
    const raf = requestAnimationFrame(() => {
      const shell = shellRef.current;
      if (!shell) return;
      if (!shell.contains(document.activeElement)) {
        const focusables = getFocusable();
        focusables[0]?.focus();
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [open, rendered]);

  useLayoutEffect(() => {
    if (!open || !rendered) return;
    const shell = shellRef.current;
    if (!shell) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const expandTransition = smoothExpand
      ? 'transform var(--detail-expand), opacity var(--detail-expand)'
      : 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease';
    const originRect = anchorRect ?? sourceEl?.getBoundingClientRect() ?? null;

    if (sourceEl && !reduced) {
      if (hiddenSourceElRef.current && hiddenSourceElRef.current !== sourceEl) {
        revealHiddenSource();
      }
      if (smoothExpand) {
        sourceEl.classList.remove('source-row-ghost-out', 'source-row-smooth-in');
        sourceEl.classList.add('source-row-smooth-out');
      } else {
        sourceEl.classList.add('source-row-ghost-out');
      }
      hiddenSourceElRef.current = sourceEl;
    }

    if (originRect && !reduced) {
      const to = shell.getBoundingClientRect();
      const dx = originRect.left - to.left;
      const dy = originRect.top - to.top;
      const sx = Math.max(0.18, originRect.width / Math.max(1, to.width));
      const sy = Math.max(0.18, originRect.height / Math.max(1, to.height));

      shell.style.transition = 'none';
      shell.style.transformOrigin = 'top left';
      shell.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
      shell.style.opacity = smoothExpand ? '0' : '0.88';
      shell.getBoundingClientRect();

      shell.style.transition = expandTransition;
      shell.style.transform = 'translate3d(0, 0, 0) scale(1, 1)';
      shell.style.opacity = '1';
    } else if (!reduced) {
      shell.style.transition = 'none';
      shell.style.transformOrigin = 'center center';
      shell.style.transform = 'scale(0.94)';
      shell.style.opacity = smoothExpand ? '0' : '0.4';
      shell.getBoundingClientRect();

      shell.style.transition = expandTransition;
      shell.style.transform = 'scale(1)';
      shell.style.opacity = '1';
    }

    if (smoothExpand || reduced) {
      setIsOpenVisual(true);
      return;
    }
    const raf = requestAnimationFrame(() => setIsOpenVisual(true));
    return () => {
      cancelAnimationFrame(raf);
      // Keep source-row-ghost-out active throughout closing transition until closeTimerRef fires
    };
  }, [open, rendered, anchorRect, sourceEl, smoothExpand]);

  useEffect(() => {
    return () => {
      revealHiddenSource();
    };
  }, []);

  if (!rendered) return null;

  const isClosing = !open;
  const displayTitle = smoothExpand && isClosing ? lastTitleRef.current : title;
  const displayChildren = smoothExpand && isClosing ? lastChildrenRef.current : children;

  return (
    <div
      className={`modal-backdrop ${smoothExpand && isClosing ? 'smooth-closing' : ''}`}
      style={{
        opacity: isOpenVisual ? 1 : 0,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={displayTitle}
    >
      <div
        ref={shellRef}
        className={`modal-sheet detail-morph-shell ${smoothExpand ? 'smooth-expand' : ''} ${isClosing ? 'is-closing' : ''} scroll-contain ${wide ? 'modal-sheet-wide' : ''} ${className} ${
          open && isOpenVisual ? 'is-open' : ''
        }`}
      >
        <div className="detail-inner-content">
          <div className="modal-header">
            <h2 className="modal-title">{displayTitle}</h2>
            <button
              type="button"
              className="btn-icon tap-target"
              onClick={onClose}
              aria-label="关闭弹窗"
              style={{ width: 34, height: 34, minWidth: 34, minHeight: 34 }}
            >
              <X size={17} strokeWidth={1.9} />
            </button>
          </div>
          {displayChildren}
        </div>
      </div>
    </div>
  );
};
