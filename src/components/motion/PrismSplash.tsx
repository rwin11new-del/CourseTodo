import React, { useEffect, useState } from 'react';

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
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <img
          src="/brand-logo.png"
          alt=""
          aria-hidden="true"
          width={68}
          height={68}
          decoding="async"
          draggable={false}
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
            objectFit: 'contain',
            pointerEvents: 'none',
          }}
        />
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
