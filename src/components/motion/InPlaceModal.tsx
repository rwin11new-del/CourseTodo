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
const SMOOTH_CLOSE_FALLBACK_MS = 900;
const SMOOTH_BLUR_PHASE_OFFSET = 0.16; // ~61ms brief blur-in before flight
const SMOOTH_BLUR_PX = 9;
const SMOOTH_FLIGHT_EASING = 'cubic-bezier(0.28, 0.08, 0.24, 1)';
const SMOOTH_BLUR_IN_EASING = 'cubic-bezier(0.2, 0.7, 0.3, 1)';
const SMOOTH_FOCUS_PULL_EASING = 'cubic-bezier(0.22, 0.6, 0.3, 1)';

const SOURCE_GHOST_CLASSES = [
  'source-row-ghost-out',
  'source-row-ghost-hold',
  'source-row-smooth-out',
  'source-row-smooth-in',
] as const;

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

const GHOST_DESCENDANT_PROPS = [
  'display',
  'flex-direction',
  'flex-wrap',
  'flex',
  'align-items',
  'align-self',
  'justify-content',
  'gap',
  'row-gap',
  'column-gap',
  'grid-template-columns',
  'grid-template-rows',
  'text-align',
  'white-space',
  'word-break',
  'padding',
  'margin',
  'box-sizing',
  'width',
  'height',
  'min-width',
  'min-height',
  'max-width',
  'max-height',
  'background',
  'border',
  'border-radius',
  'box-shadow',
  'color',
  'font',
  'font-variant-numeric',
  'font-feature-settings',
  'letter-spacing',
  'line-height',
  'opacity',
  'overflow',
  'text-overflow',
  'vertical-align',
  'fill',
  'stroke',
] as const;

const copyComputedStyles = (src: Element, dst: Element) => {
  if (!(src instanceof HTMLElement || src instanceof SVGElement) || !(dst instanceof HTMLElement || dst instanceof SVGElement)) {
    return;
  }
  const cs = window.getComputedStyle(src);
  const st = dst.style;
  for (const prop of GHOST_DESCENDANT_PROPS) {
    const val = cs.getPropertyValue(prop);
    if (val) st.setProperty(prop, val);
  }
  st.transition = 'none';
  st.animation = 'none';
  st.pointerEvents = 'none';
};

/**
 * Builds a non-interactive, exact 1:1 visual clone of the source card so the
 * closing focus-pull lands pixel-for-pixel on the real card with zero pop,
 * zero double-vision, and zero background bleed-through.
 * Copies computed styles recursively so ancestor-scoped CSS rules stay intact
 * even while flying in document.body above the backdrop.
 */
const createSourceCardGhost = (source: HTMLElement, targetRect: DOMRect): HTMLElement => {
  const ghost = source.cloneNode(true) as HTMLElement;
  ghost.classList.remove(...SOURCE_GHOST_CLASSES);
  ghost.classList.add('card-close-ghost');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.removeAttribute('id');
  ghost.removeAttribute('tabindex');
  ghost.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  if ('disabled' in ghost) {
    (ghost as HTMLButtonElement).disabled = false;
  }

  // Snapshot exact computed layout/visual styles for root and every descendant
  // before overriding root placement/animation properties.
  copyComputedStyles(source, ghost);
  const srcKids = source.querySelectorAll('*');
  const dstKids = ghost.querySelectorAll('*');
  const count = Math.min(srcKids.length, dstKids.length);
  for (let i = 0; i < count; i += 1) {
    copyComputedStyles(srcKids[i], dstKids[i]);
  }

  const st = ghost.style;
  st.position = 'fixed';
  st.left = `${targetRect.left}px`;
  st.top = `${targetRect.top}px`;
  st.width = `${targetRect.width}px`;
  st.height = `${targetRect.height}px`;
  st.margin = '0';
  st.boxSizing = 'border-box';
  st.outline = 'none';
  st.opacity = '0';
  st.filter = `blur(${SMOOTH_BLUR_PX}px)`;
  st.transformOrigin = 'top left';
  return ghost;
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
  const backdropBgRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const closeRafRef = useRef<number | null>(null);
  const closeAnimsRef = useRef<Animation[]>([]);
  const activeGhostRef = useRef<HTMLElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const hiddenSourceElRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const lastChildrenRef = useRef<React.ReactNode>(children);
  const lastTitleRef = useRef(title);

  // Keep the last open content/title so the close animation renders the real
  // detail card content while blurring and shrinking back into its source.
  if (open) {
    lastChildrenRef.current = children;
    lastTitleRef.current = title;
  }

  const cleanupCloseEffects = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (closeRafRef.current) {
      cancelAnimationFrame(closeRafRef.current);
      closeRafRef.current = null;
    }
    if (closeAnimsRef.current.length > 0) {
      for (const anim of closeAnimsRef.current) {
        try {
          anim.cancel();
        } catch {
          // Ignore already finished/canceled animations.
        }
      }
      closeAnimsRef.current = [];
    }
    if (activeGhostRef.current) {
      activeGhostRef.current.remove();
      activeGhostRef.current = null;
    }
  };

  const revealHiddenSource = () => {
    hiddenSourceElRef.current?.classList.remove(...SOURCE_GHOST_CLASSES);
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
      const target = e.target;
      // Let open portaled popovers (GlassSelect / GlassDatePicker) own their Escape / Tab
      if (
        e.defaultPrevented ||
        (active instanceof Element && active.closest('.glass-popover')) ||
        (target instanceof Element && target.closest('.glass-popover'))
      ) {
        return;
      }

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
      cleanupCloseEffects();
      setRendered(true);
    } else if (rendered) {
      cleanupCloseEffects();
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const shell = shellRef.current;
      const backdropBg = backdropBgRef.current;
      const innerEl = shell?.querySelector<HTMLElement>('.detail-inner-content') ?? null;

      // Always prefer the live connected source card rect so scrolled/resized
      // layouts land on the exact pixel position and size of the trigger card.
      const liveSource =
        sourceEl && document.contains(sourceEl)
          ? sourceEl
          : hiddenSourceElRef.current && document.contains(hiddenSourceElRef.current)
            ? hiddenSourceElRef.current
            : null;
      const targetRect = liveSource?.getBoundingClientRect() ?? anchorRect ?? null;

      setIsOpenVisual(false);

      let settled = false;
      const finishClose = () => {
        if (settled) return;
        settled = true;
        // Reveal the real source card directly under the crisp 1:1 ghost before
        // removing the ghost so the handoff frame has zero blank hole and zero pop.
        revealHiddenSource();
        if (activeGhostRef.current) {
          activeGhostRef.current.remove();
          activeGhostRef.current = null;
        }
        cleanupCloseEffects();
        setRendered(false);
        const restoreEl = lastFocusedRef.current;
        if (restoreEl && document.contains(restoreEl)) {
          restoreEl.focus();
        } else if (fallbackFocusRef?.current && document.contains(fallbackFocusRef.current)) {
          fallbackFocusRef.current.focus();
        }
      };

      let closeDelay = reduced ? 100 : 205;
      if (shell && !reduced) {
        if (smoothExpand) {
          // Sample current shell visual transform/opacity/filter in case close
          // interrupts an in-flight expand animation.
          const currentCs = window.getComputedStyle(shell);
          const currentRect = shell.getBoundingClientRect();
          const currentTransform =
            currentCs.transform && currentCs.transform !== 'none'
              ? currentCs.transform
              : 'translate3d(0px, 0px, 0px) scale(1, 1)';
          const currentOpacity = parseFloat(currentCs.opacity) || 1;
          const base = getLayoutRect(shell);

          // Hold the real source card hidden throughout the entire close flight
          // so there is never a double-image behind the moving card/modal.
          if (liveSource) {
            if (hiddenSourceElRef.current && hiddenSourceElRef.current !== liveSource) {
              revealHiddenSource();
            }
            liveSource.classList.remove(...SOURCE_GHOST_CLASSES);
            liveSource.classList.add('source-row-ghost-hold');
            hiddenSourceElRef.current = liveSource;
          }

          // Cancel any CSS transitions on shell/inner/backdrop so WAAPI owns the
          // entire 380ms sequence on one synchronized clock with zero drift.
          shell.style.transition = 'none';
          shell.style.transformOrigin = 'top left';
          if (innerEl) {
            innerEl.style.transition = 'none';
          }
          if (backdropBg) {
            backdropBg.style.transition = 'none';
          }

          const anims: Animation[] = [];
          const tBlur = SMOOTH_BLUR_PHASE_OFFSET;

          // Subtle centered 1.5% press-back during the brief blur phase.
          const pressScale = 0.985;
          const pressLeft = currentRect.left + currentRect.width * ((1 - pressScale) / 2);
          const pressTop = currentRect.top + currentRect.height * ((1 - pressScale) / 2);
          const pressW = currentRect.width * pressScale;
          const pressH = currentRect.height * pressScale;
          const pressShellTransform = `translate3d(${pressLeft - base.left}px, ${pressTop - base.top}px, 0px) scale(${pressW / Math.max(1, base.width)}, ${pressH / Math.max(1, base.height)})`;

          if (targetRect && liveSource) {
            const dx = targetRect.left - base.left;
            const dy = targetRect.top - base.top;
            const sx = Math.max(0.01, targetRect.width / Math.max(1, base.width));
            const sy = Math.max(0.01, targetRect.height / Math.max(1, base.height));
            const targetShellTransform = `translate3d(${dx}px, ${dy}px, 0px) scale(${sx}, ${sy})`;

            // Create an exact 1:1 visual clone of the real trigger card mounted
            // on document.body (outside backdrop opacity) so it flies solidly on
            // the exact same trajectory and arrives razor-sharp (blur 0px) at the
            // exact position and dimensions of the trigger card.
            const ghost = createSourceCardGhost(liveSource, targetRect);
            document.body.appendChild(ghost);
            activeGhostRef.current = ghost;

            const ghostStartTransform = `translate3d(${currentRect.left - targetRect.left}px, ${currentRect.top - targetRect.top}px, 0px) scale(${currentRect.width / Math.max(1, targetRect.width)}, ${currentRect.height / Math.max(1, targetRect.height)})`;
            const ghostPressTransform = `translate3d(${pressLeft - targetRect.left}px, ${pressTop - targetRect.top}px, 0px) scale(${pressW / Math.max(1, targetRect.width)}, ${pressH / Math.max(1, targetRect.height)})`;

            anims.push(
              shell.animate(
                [
                  { offset: 0, transform: currentTransform, easing: SMOOTH_BLUR_IN_EASING },
                  { offset: tBlur, transform: pressShellTransform, easing: SMOOTH_FLIGHT_EASING },
                  { offset: 1, transform: targetShellTransform },
                ],
                { duration: SMOOTH_EXPAND_MS, fill: 'forwards', easing: 'linear' }
              ),
              shell.animate(
                [
                  { offset: 0, filter: 'blur(0px)', easing: SMOOTH_BLUR_IN_EASING },
                  { offset: tBlur, filter: `blur(${SMOOTH_BLUR_PX}px)`, easing: SMOOTH_FOCUS_PULL_EASING },
                  { offset: 1, filter: 'blur(0px)' },
                ],
                { duration: SMOOTH_EXPAND_MS, fill: 'forwards', easing: 'linear' }
              ),
              shell.animate(
                [
                  { offset: 0, opacity: currentOpacity },
                  { offset: tBlur, opacity: 1 },
                  { offset: 0.56, opacity: 1, easing: 'ease-out' },
                  { offset: 0.92, opacity: 0 },
                  { offset: 1, opacity: 0 },
                ],
                { duration: SMOOTH_EXPAND_MS, fill: 'forwards', easing: 'linear' }
              ),
              ghost.animate(
                [
                  { offset: 0, transform: ghostStartTransform, easing: SMOOTH_BLUR_IN_EASING },
                  { offset: tBlur, transform: ghostPressTransform, easing: SMOOTH_FLIGHT_EASING },
                  { offset: 1, transform: 'translate3d(0px, 0px, 0px) scale(1, 1)' },
                ],
                { duration: SMOOTH_EXPAND_MS, fill: 'forwards', easing: 'linear' }
              ),
              ghost.animate(
                [
                  { offset: 0, filter: `blur(${SMOOTH_BLUR_PX}px)` },
                  { offset: tBlur, filter: `blur(${SMOOTH_BLUR_PX}px)`, easing: SMOOTH_FOCUS_PULL_EASING },
                  { offset: 1, filter: 'blur(0px)' },
                ],
                { duration: SMOOTH_EXPAND_MS, fill: 'forwards', easing: 'linear' }
              ),
              ghost.animate(
                [
                  { offset: 0, opacity: 0 },
                  { offset: tBlur, opacity: 0, easing: 'ease-in-out' },
                  { offset: 0.54, opacity: 1 },
                  { offset: 1, opacity: 1 },
                ],
                { duration: SMOOTH_EXPAND_MS, fill: 'forwards', easing: 'linear' }
              )
            );
          } else {
            // Fallback when trigger card is detached (e.g. hidden notice deleted).
            const fallbackEnd = targetRect
              ? `translate3d(${targetRect.left - base.left}px, ${targetRect.top - base.top}px, 0px) scale(${Math.max(0.01, targetRect.width / Math.max(1, base.width))}, ${Math.max(0.01, targetRect.height / Math.max(1, base.height))})`
              : 'translate3d(0px, 0px, 0px) scale(0.92, 0.92)';
            if (!targetRect) {
              shell.style.transformOrigin = 'center center';
            }
            anims.push(
              shell.animate(
                [
                  { offset: 0, transform: currentTransform, easing: SMOOTH_BLUR_IN_EASING },
                  { offset: tBlur, transform: targetRect ? pressShellTransform : 'scale(0.985)', easing: SMOOTH_FLIGHT_EASING },
                  { offset: 1, transform: fallbackEnd },
                ],
                { duration: SMOOTH_EXPAND_MS, fill: 'forwards', easing: 'linear' }
              ),
              shell.animate(
                [
                  { offset: 0, filter: 'blur(0px)', easing: SMOOTH_BLUR_IN_EASING },
                  { offset: tBlur, filter: `blur(${SMOOTH_BLUR_PX}px)`, easing: SMOOTH_FOCUS_PULL_EASING },
                  { offset: 1, filter: 'blur(0px)' },
                ],
                { duration: SMOOTH_EXPAND_MS, fill: 'forwards', easing: 'linear' }
              ),
              shell.animate(
                [
                  { offset: 0, opacity: currentOpacity },
                  { offset: tBlur, opacity: 1, easing: 'ease-out' },
                  { offset: 1, opacity: 0 },
                ],
                { duration: SMOOTH_EXPAND_MS, fill: 'forwards', easing: 'linear' }
              )
            );
          }

          if (innerEl) {
            anims.push(
              innerEl.animate(
                [
                  { offset: 0, opacity: 1, transform: 'translateY(0px)', easing: SMOOTH_BLUR_IN_EASING },
                  { offset: tBlur, opacity: 0.48, transform: 'translateY(2px)', easing: 'ease-out' },
                  { offset: 0.46, opacity: 0, transform: 'translateY(4px)' },
                  { offset: 1, opacity: 0, transform: 'translateY(4px)' },
                ],
                { duration: SMOOTH_EXPAND_MS, fill: 'forwards', easing: 'linear' }
              )
            );
          }

          if (backdropBg) {
            anims.push(
              backdropBg.animate(
                [
                  { offset: 0, opacity: 1, easing: SMOOTH_BLUR_IN_EASING },
                  { offset: tBlur, opacity: 0.92, easing: 'cubic-bezier(0.32, 0.08, 0.35, 1)' },
                  { offset: 0.92, opacity: 0 },
                  { offset: 1, opacity: 0 },
                ],
                { duration: SMOOTH_EXPAND_MS, fill: 'forwards', easing: 'linear' }
              )
            );
          }

          closeAnimsRef.current = anims;
          const primaryAnim = anims[0];
          if (primaryAnim) {
            primaryAnim.onfinish = () => {
              // Ensure the crisp 1:1 arrival frame (blur 0px, exact targetRect)
              // is committed before revealing sourceEl and removing the ghost.
              closeRafRef.current = requestAnimationFrame(() => {
                finishClose();
              });
            };
          }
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
      cleanupCloseEffects();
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
        sourceEl.classList.remove('source-row-ghost-out', 'source-row-ghost-hold', 'source-row-smooth-in');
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
      shell.style.filter = 'none';
      shell.style.transformOrigin = 'top left';
      shell.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
      shell.style.opacity = smoothExpand ? '0' : '0.88';
      shell.getBoundingClientRect();

      shell.style.transition = expandTransition;
      shell.style.transform = 'translate3d(0, 0, 0) scale(1, 1)';
      shell.style.opacity = '1';
    } else if (!reduced) {
      shell.style.transition = 'none';
      shell.style.filter = 'none';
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
    };
  }, [open, rendered, anchorRect, sourceEl, smoothExpand]);

  useEffect(() => {
    return () => {
      cleanupCloseEffects();
      revealHiddenSource();
    };
  }, []);

  if (!rendered) return null;

  const isClosing = !open;
  const displayTitle = smoothExpand && isClosing ? lastTitleRef.current : title;
  const displayChildren = smoothExpand && isClosing ? lastChildrenRef.current : children;

  const sheetEl = (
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
  );

  if (smoothExpand) {
    return (
      <>
        <div
          ref={backdropBgRef}
          className={`modal-backdrop-bg ${isClosing ? 'smooth-closing' : ''}`}
          style={{ opacity: isOpenVisual ? 1 : 0 }}
          aria-hidden="true"
        />
        <div
          className={`modal-backdrop modal-backdrop-layer ${isClosing ? 'smooth-closing' : ''}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          role="dialog"
          aria-modal="true"
          aria-label={displayTitle}
        >
          {sheetEl}
        </div>
      </>
    );
  }

  return (
    <div
      className="modal-backdrop"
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
      {sheetEl}
    </div>
  );
};
