const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusableIn(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) =>
      el.getAttribute('aria-hidden') !== 'true' &&
      !el.closest('.glass-popover') &&
      el.getClientRects().length > 0
  );
}

/**
 * Moves focus to the next (direction = 1) or previous (direction = -1)
 * focusable element relative to `trigger` in its owning modal or document.
 * Wraps cleanly at modal boundaries so focus never escapes to the background.
 */
export function focusRelativeToTrigger(
  trigger: HTMLElement | null,
  direction: 1 | -1
): HTMLElement | null {
  if (!trigger) return null;
  const modalRoot = trigger.closest<HTMLElement>('[role="dialog"][aria-modal="true"]');
  const scope: ParentNode = modalRoot ?? document;
  const focusables = getFocusableIn(scope);
  if (focusables.length === 0) return null;

  const idx = focusables.indexOf(trigger);
  if (idx === -1) {
    const fallback = direction === 1 ? focusables[0] : focusables[focusables.length - 1];
    fallback?.focus();
    return fallback ?? null;
  }

  let nextIdx = idx + direction;
  if (modalRoot) {
    nextIdx = (nextIdx + focusables.length) % focusables.length;
  } else if (nextIdx < 0 || nextIdx >= focusables.length) {
    return null;
  }

  const target = focusables[nextIdx];
  target?.focus();
  return target ?? null;
}
