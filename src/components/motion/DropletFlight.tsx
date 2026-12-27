/**
 * Rule 7: Cross-region parabolic droplet flight trajectory.
 * Connects distant triggers (e.g. "开始专注" in Today card) to their target
 * pill in the top toolbar with a visible liquid arc and impact ring.
 */
export function launchDropletFlight(
  fromEl: HTMLElement | null,
  toEl: HTMLElement | null,
  onArrive?: () => void
): void {
  if (typeof window === 'undefined' || !fromEl || !toEl) {
    onArrive?.();
    return;
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    onArrive?.();
    return;
  }

  const a = fromEl.getBoundingClientRect();
  const b = toEl.getBoundingClientRect();
  const x0 = a.left + a.width * 0.5;
  const y0 = a.top + a.height * 0.5;
  const x1 = b.left + b.width * 0.5;
  const y1 = b.top + b.height * 0.5;
  const cx = (x0 + x1) * 0.5 - 24;
  const cy = Math.min(y0, y1) - 96;

  const drop = document.createElement('div');
  drop.setAttribute('aria-hidden', 'true');
  drop.style.cssText = [
    'position:fixed',
    'left:0',
    'top:0',
    'width:16px',
    'height:16px',
    'border-radius:50%',
    'z-index:9999',
    'pointer-events:none',
    'background:radial-gradient(circle at 32% 30%, #a7f3d0 0%, #10b981 55%, #047857 100%)',
    'box-shadow:0 0 18px rgba(16,185,129,0.65), inset 0 1.5px 2px rgba(255,255,255,0.88)',
  ].join(';');
  document.body.appendChild(drop);

  const dur = 390;
  const t0 = performance.now();

  const tick = (now: number) => {
    const raw = Math.min(1, (now - t0) / dur);
    const u = 1 - Math.pow(1 - raw, 3);
    const inv = 1 - u;
    const x = inv * inv * x0 + 2 * inv * u * cx + u * u * x1;
    const y = inv * inv * y0 + 2 * inv * u * cy + u * u * y1;
    const stretch = 1 + Math.sin(raw * Math.PI) * 0.5;
    const squash = 1 / Math.sqrt(stretch);
    const angle = Math.atan2(y1 - y0, x1 - x0);

    drop.style.transform = `translate3d(${x - 8}px, ${y - 8}px, 0) rotate(${angle}rad) scaleX(${stretch.toFixed(2)}) scaleY(${squash.toFixed(2)})`;

    if (raw < 1) {
      requestAnimationFrame(tick);
    } else {
      drop.remove();
      // Spawn subtle impact ring at target
      const ring = document.createElement('div');
      ring.className = 'droplet-impact-ring';
      ring.style.left = `${x1 - 14}px`;
      ring.style.top = `${y1 - 14}px`;
      document.body.appendChild(ring);
      window.setTimeout(() => ring.remove(), 400);
      onArrive?.();
    }
  };

  requestAnimationFrame(tick);
}
