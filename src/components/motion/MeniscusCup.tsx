import React from 'react';

interface MeniscusCupProps {
  progress: number; // 0..100
  label: string;
  valueText: string;
  tone?: 'sky' | 'emerald';
  size?: number;
}

/**
 * Rule 9.2: Dual-wave SVG glass liquid meniscus cup replacing static progress bars.
 */
export const MeniscusCup: React.FC<MeniscusCupProps> = ({
  progress,
  label,
  valueText,
  tone = 'emerald',
  size = 108,
}) => {
  const clamped = Math.max(4, Math.min(98, Math.round(progress)));
  const uid = React.useId().replace(/:/g, '');
  const waterTop = 100 - clamped;

  const frontColor = tone === 'emerald' ? '#10b981' : '#0ea5e9';
  const backColor = tone === 'emerald' ? '#34d399' : '#38bdf8';

  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.28),
        overflow: 'hidden',
        flexShrink: 0,
        border: '1.4px solid var(--glass-rim)',
        background: 'var(--glass-subtle-bg)',
        boxShadow:
          'inset 0 1.5px 0 rgba(255,255,255,0.85), inset 1.2px 0 0 rgba(255,255,255,0.55)',
      }}
      aria-label={`${label} ${valueText}`}
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      >
        <defs>
          <linearGradient id={`cup-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={frontColor} stopOpacity="0.62" />
            <stop offset="100%" stopColor={frontColor} stopOpacity="0.90" />
          </linearGradient>
        </defs>

        {/* Back gentle wave */}
        <g
          className="meniscus-wave-back"
          style={{ transformOrigin: 'center', willChange: 'transform' }}
        >
          <path
            d={`M0 ${waterTop} Q 12.5 ${waterTop - 4}, 25 ${waterTop} T 50 ${waterTop} T 75 ${waterTop} T 100 ${waterTop} T 125 ${waterTop} T 150 ${waterTop} T 175 ${waterTop} T 200 ${waterTop} V 105 H 0 Z`}
            fill={backColor}
            fillOpacity="0.32"
          />
        </g>

        {/* Front meniscus wave */}
        <g
          className="meniscus-wave-front"
          style={{ transformOrigin: 'center', willChange: 'transform' }}
        >
          <path
            d={`M0 ${waterTop + 1} Q 12.5 ${waterTop + 5}, 25 ${waterTop + 1} T 50 ${waterTop + 1} T 75 ${waterTop + 1} T 100 ${waterTop + 1} T 125 ${waterTop + 1} T 150 ${waterTop + 1} T 175 ${waterTop + 1} T 200 ${waterTop + 1} V 105 H 0 Z`}
            fill={`url(#cup-grad-${uid})`}
          />
          <path
            d={`M0 ${waterTop + 1} Q 12.5 ${waterTop + 5}, 25 ${waterTop + 1} T 50 ${waterTop + 1} T 75 ${waterTop + 1} T 100 ${waterTop + 1} T 125 ${waterTop + 1} T 150 ${waterTop + 1} T 175 ${waterTop + 1} T 200 ${waterTop + 1}`}
            fill="none"
            stroke="rgba(255,255,255,0.88)"
            strokeWidth="2"
          />
        </g>

        {/* Vertical left glass specular reflection */}
        <rect x="8" y="12" width="4" height="72" rx="2" fill="rgba(255,255,255,0.34)" />
      </svg>

      {/* Center readable value (lifted slightly when fill sits near the middle band) */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: clamped >= 24 && clamped <= 52 ? 'flex-start' : 'center',
          padding: clamped >= 24 && clamped <= 52 ? '16px 8px 8px' : 8,
          textAlign: 'center',
        }}
      >
        <span
          className="tabular-nums"
          style={{
            fontSize: size > 100 ? 22 : 18,
            fontWeight: 700,
            color: clamped > 52 ? '#ffffff' : 'var(--ink-primary)',
            textShadow: clamped > 52 ? '0 1px 6px rgba(0,0,0,0.18)' : 'none',
            lineHeight: 1.1,
          }}
        >
          {valueText}
        </span>
        <span
          style={{
            fontSize: 11,
            fontWeight: 600,
            marginTop: 3,
            color: clamped > 52 ? 'rgba(255,255,255,0.9)' : 'var(--ink-secondary)',
          }}
        >
          {label}
        </span>
      </div>
    </div>
  );
};
