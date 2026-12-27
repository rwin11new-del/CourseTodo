import React, { useEffect, useState } from 'react';
import { PrismMark } from '../icons';

interface PrismSplashProps {
  visible: boolean;
  onFinish: () => void;
}

/**
 * Rule 10: < 1s (0.82s total) prism lens launch splash.
 * Never blocks the user with a spinner; smoothly fades into the workspace.
 */
export const PrismSplash: React.FC<PrismSplashProps> = ({ visible, onFinish }) => {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setFading(false);

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      const quick = window.setTimeout(onFinish, 140);
      return () => window.clearTimeout(quick);
    }

    const t1 = window.setTimeout(() => setFading(true), 560);
    const t2 = window.setTimeout(() => onFinish(), 820);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [visible, onFinish]);

  if (!visible) return null;

  return (
    <div
      className={`prism-launch-splash ${fading ? 'is-gone' : ''}`}
      role="status"
      aria-label="课迹启动中"
    >
      <div
        className="prism-splash-mark"
        style={{
          width: 68,
          height: 68,
          borderRadius: 20,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(145deg, #0b6fd6 0%, #0ea5e9 56%, #10b981 100%)',
          boxShadow:
            '0 22px 48px -12px rgba(14, 165, 233, 0.45), inset 0 1.6px 0 rgba(255, 255, 255, 0.65)',
        }}
      >
        <PrismMark size={34} />
      </div>
      <div
        style={{
          fontSize: 20,
          fontWeight: 700,
          letterSpacing: '0.06em',
          color: 'var(--ink-primary)',
        }}
      >
        课迹
      </div>
    </div>
  );
};
