import React, { useEffect, useRef } from 'react';

interface SakuraPetal {
  x: number;
  y: number;
  s: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
}

const PETAL_COLORS = ['#ffc0cb', '#ffd6de', '#ffebee'] as const;
const MAX_PETALS = 80;

/**
 * Global non-interactive Canvas sakura mouse trail.
 * - Coalesces mousemove events within one frame into at most 1–2 spawned petals
 *   (capped at MAX_PETALS = 80).
 * - After the mouse stops, existing petals continue swaying, falling, and
 *   fading out at their natural velocity until all are gone.
 * - Self-continues rAF ONLY while petals.length > 0; once empty, clears the
 *   canvas and stops requesting frames until the mouse moves again.
 * - Honors document.hidden, prefers-reduced-motion, DPR, and full unmount cleanup.
 */
export const SakuraTrail: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const petals: SakuraPetal[] = [];
    let rafId = 0;
    let lastTs = 0;
    let drawCount = 0;
    let spawnedThisFrame = false;
    let width = 0;
    let height = 0;
    let disposed = false;

    const reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = reducedMq.matches;

    const syncDataset = () => {
      canvas.dataset.pending = rafId ? 'true' : 'false';
      canvas.dataset.count = String(petals.length);
      canvas.dataset.draws = String(drawCount);
      canvas.dataset.reduced = reducedMotion ? 'true' : 'false';
    };

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const cancelPending = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      syncDataset();
    };

    const clearCanvas = () => {
      ctx.clearRect(0, 0, width, height);
    };

    const drawPetal = (p: SakuraPetal, swayOffset: number, alpha: number) => {
      const s = p.s;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = p.color;
      ctx.translate(p.x + swayOffset, p.y);
      ctx.rotate(p.rot);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-s / 2, -s / 2, -s, s / 3, 0, s);
      ctx.bezierCurveTo(s, s / 3, s / 2, -s / 2, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const scheduleDraw = () => {
      if (disposed || rafId || document.hidden || reducedMotion) return;
      rafId = requestAnimationFrame(tick);
      syncDataset();
    };

    const tick = (now: number) => {
      rafId = 0;
      spawnedThisFrame = false;
      if (disposed || document.hidden || reducedMotion) {
        syncDataset();
        return;
      }

      // Clamp dt after idle/tab resume so petals never jump abruptly
      const rawDt = lastTs ? (now - lastTs) / 1000 : 1 / 60;
      const dt = rawDt > 0.12 ? 1 / 60 : Math.min(0.05, Math.max(0.004, rawDt));
      lastTs = now;

      clearCanvas();

      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        p.life += dt;
        const progress = p.life / p.maxLife;
        if (progress >= 1 || p.y > height + 20) {
          petals.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;
        const swayOffset = Math.sin(p.life * p.swayFreq + p.swayPhase) * p.swayAmp;
        drawPetal(p, swayOffset, p.alpha * (1 - progress));
      }

      drawCount += 1;

      if (petals.length > 0) {
        scheduleDraw();
      } else {
        lastTs = 0;
        clearCanvas();
        syncDataset();
      }
    };

    const spawnAt = (clientX: number, clientY: number) => {
      if (disposed || document.hidden || reducedMotion) return;
      if (!spawnedThisFrame) {
        spawnedThisFrame = true;
        const count = Math.random() < 0.5 ? 1 : 2;
        for (let i = 0; i < count; i++) {
          if (petals.length >= MAX_PETALS) {
            petals.shift();
          }
          const s = 3.5 + Math.random() * 3.5; // 3.5 - 7 px
          const maxLife = 1.2 + Math.random() * 0.9;
          petals.push({
            x: clientX + (Math.random() * 8 - 4), // ±4px
            y: clientY + (Math.random() * 8 - 4), // ±4px
            s,
            color: PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)],
            alpha: 0.35 + Math.random() * 0.3, // 0.35 - 0.65
            life: 0,
            maxLife,
            vx: (Math.random() - 0.5) * 14,
            vy: 20 + Math.random() * 24,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 2.2,
            swayAmp: 6 + Math.random() * 8,
            swayFreq: 2.4 + Math.random() * 2.0,
            swayPhase: Math.random() * Math.PI * 2,
          });
        }
      }
      scheduleDraw();
    };

    const onMouseMove = (e: MouseEvent) => {
      spawnAt(e.clientX, e.clientY);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        cancelPending();
      } else if (petals.length > 0 && !reducedMotion) {
        lastTs = 0;
        scheduleDraw();
      }
    };

    const onReducedChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      if (reducedMotion) {
        petals.length = 0;
        lastTs = 0;
        clearCanvas();
        cancelPending();
      } else {
        syncDataset();
      }
    };

    resize();
    syncDataset();

    let dprMq: MediaQueryList | null = null;
    const bindDprListener = () => {
      dprMq?.removeEventListener('change', onDprChange);
      dprMq = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      dprMq.addEventListener('change', onDprChange);
    };
    const onDprChange = () => {
      resize();
      bindDprListener();
    };
    bindDprListener();

    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    reducedMq.addEventListener('change', onReducedChange);

    return () => {
      disposed = true;
      cancelPending();
      clearCanvas();
      dprMq?.removeEventListener('change', onDprChange);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reducedMq.removeEventListener('change', onReducedChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="sakura-trail-canvas"
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 45,
      }}
    />
  );
};
