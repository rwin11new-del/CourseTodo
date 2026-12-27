/**
 * Rule 8: Emerald 8-point sparkle micro-burst on task completion.
 * Replaces ugly text-decoration: line-through.
 */
export function burstEmeraldSparkles(anchorEl: HTMLElement | null): void {
  if (typeof window === 'undefined' || !anchorEl) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const r = anchorEl.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;

  for (let i = 0; i < 8; i++) {
    const p = document.createElement('span');
    p.setAttribute('aria-hidden', 'true');
    const ang = (i / 8) * Math.PI * 2;
    const dist = 15 + (i % 2) * 8;
    p.style.cssText =
      'position:fixed;left:0;top:0;width:5px;height:5px;border-radius:50%;pointer-events:none;z-index:9999;' +
      'background:#10b981;box-shadow:0 0 8px rgba(16,185,129,0.75);' +
      `transform:translate3d(${cx}px,${cy}px,0) scale(1);opacity:1;` +
      'transition:transform 360ms cubic-bezier(0.22,1,0.36,1),opacity 360ms ease;';
    document.body.appendChild(p);
    requestAnimationFrame(() => {
      p.style.transform = `translate3d(${cx + Math.cos(ang) * dist}px,${cy + Math.sin(ang) * dist}px,0) scale(0.2)`;
      p.style.opacity = '0';
    });
    window.setTimeout(() => p.remove(), 390);
  }
}
