import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from '../icons';

interface InPlaceModalProps {
  open: boolean;
  title: string;
  anchorRect?: DOMRect | null;
  sourceEl?: HTMLElement | null;
  fallbackFocusRef?: React.RefObject<HTMLElement | null>;
  wide?: boolean;
  className?: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Rule 6: 0.20s in-place bidirectional zoom modal with ZERO-GHOSTING text isolation.
 *   0-60ms: source card content fades out immediately (opacity: 0)
 *   0-200ms: glass container zooms smoothly from anchorRect to center
 *   95-200ms: modal inner text crisply fades in (never overlapping source text)
 */
export const InPlaceModal: React.FC<InPlaceModalProps> = ({
  open,
  title,
  anchorRect,
  sourceEl,
  fallbackFocusRef,
  wide = false,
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

  const revealHiddenSource = () => {
    hiddenSourceElRef.current?.classList.remove('source-row-ghost-out');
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

  useEffect(() => {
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

      if (shell && !reduced) {
        if (targetRect) {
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

      closeTimerRef.current = window.setTimeout(() => {
        revealHiddenSource();
        setRendered(false);
        const restoreEl = lastFocusedRef.current;
        if (restoreEl && document.contains(restoreEl)) {
          restoreEl.focus();
        } else if (fallbackFocusRef?.current && document.contains(fallbackFocusRef.current)) {
          fallbackFocusRef.current.focus();
        }
        closeTimerRef.current = null;
      }, reduced ? 100 : 205);
    }
    return () => {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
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
    const originRect = anchorRect ?? sourceEl?.getBoundingClientRect() ?? null;

    if (sourceEl && !reduced) {
      if (hiddenSourceElRef.current && hiddenSourceElRef.current !== sourceEl) {
        revealHiddenSource();
      }
      sourceEl.classList.add('source-row-ghost-out');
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
      shell.style.opacity = '0.88';
      shell.getBoundingClientRect();

      shell.style.transition = 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease';
      shell.style.transform = 'translate3d(0, 0, 0) scale(1, 1)';
      shell.style.opacity = '1';
    } else if (!reduced) {
      shell.style.transition = 'none';
      shell.style.transformOrigin = 'center center';
      shell.style.transform = 'scale(0.94)';
      shell.style.opacity = '0.4';
      shell.getBoundingClientRect();

      shell.style.transition = 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease';
      shell.style.transform = 'scale(1)';
      shell.style.opacity = '1';
    }

    const raf = requestAnimationFrame(() => setIsOpenVisual(true));
    return () => {
      cancelAnimationFrame(raf);
      // Keep source-row-ghost-out active throughout closing transition until closeTimerRef fires
    };
  }, [open, rendered, anchorRect, sourceEl]);

  useEffect(() => {
    return () => {
      revealHiddenSource();
    };
  }, []);

  if (!rendered) return null;

  return (
    <div
      className="modal-backdrop"
      style={{
        opacity: isOpenVisual ? 1 : 0,
        transition: 'opacity 180ms ease',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        ref={shellRef}
        className={`modal-sheet detail-morph-shell scroll-contain ${wide ? 'modal-sheet-wide' : ''} ${className} ${
          open && isOpenVisual ? 'is-open' : ''
        }`}
      >
        <div className="detail-inner-content">
          <div className="modal-header">
            <h2 className="modal-title">{title}</h2>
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
          {children}
        </div>
      </div>
    </div>
  );
};
