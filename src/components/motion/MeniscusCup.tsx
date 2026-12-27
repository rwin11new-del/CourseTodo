import React from 'react';

interface MeniscusCupProps {
  progress: number; // 0..100
  label: string;
  valueText: string;
  tone?: 'sky' | 'emerald';
  size?: number;
}

/**
 * Rule 9.2: Dual-wave SVG glass liquid meniscus cup.
 * Uses a single unified rounded contour for both the outer glass rim and the
 * water clipPath so corners stay razor-clean with zero left vertical bar.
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
  const cornerRadius = 26;

  const frontColor = tone === 'emerald' ? '#70fc8e' : '#3765f6';
  const backColor = tone === 'emerald' ? '#4be86d' : '#6e93ff';

  const liftText = clamped >= 24 && clamped <= 54;
  const overLiquid = clamped > 54;
  const textOnFill = tone === 'emerald' ? '#0e3b20' : '#ffffff';

  return (
    <div
      className="meniscus-cup"
      style={{
        position: 'relative',
        width: size,
        height: size,
        borderRadius: `${cornerRadius}%`,
        flexShrink: 0,
        backdropFilter: 'blur(18px) saturate(160%)',
        WebkitBackdropFilter: 'blur(18px) saturate(160%)',
        background: 'transparent',
      }}
      aria-label={`${label} ${valueText}`}
    >
      <svg
        viewBox="0 0 100 100"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
        aria-hidden="true"
      >
        <defs>
          <clipPath id={`cup-clip-${uid}`}>
            <rect x="1.2" y="1.2" width="97.6" height="97.6" rx={cornerRadius - 1} ry={cornerRadius - 1} />
          </clipPath>
          <linearGradient id={`cup-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={frontColor} stopOpacity="0.68" />
            <stop offset="100%" stopColor={frontColor} stopOpacity="0.92" />
          </linearGradient>
          <linearGradient id={`cup-tint-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgba(255,255,255,0.18)" />
            <stop offset="55%" stopColor="rgba(255,255,255,0.03)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.12)" />
          </linearGradient>
        </defs>

        {/* Unified translucent interior + clipped animated waves */}
        <g clipPath={`url(#cup-clip-${uid})`}>
          <rect x="0" y="0" width="100" height="100" fill={`url(#cup-tint-${uid})`} />

          {/* Back gentle wave */}
          <g
            className="meniscus-wave-back"
            style={{ transformOrigin: 'center', willChange: 'transform' }}
          >
            <path
              d={`M0 ${waterTop} Q 12.5 ${waterTop - 3.6}, 25 ${waterTop} T 50 ${waterTop} T 75 ${waterTop} T 100 ${waterTop} T 125 ${waterTop} T 150 ${waterTop} T 175 ${waterTop} T 200 ${waterTop} V 104 H 0 Z`}
              fill={backColor}
              fillOpacity="0.34"
            />
          </g>

          {/* Front meniscus wave */}
          <g
            className="meniscus-wave-front"
            style={{ transformOrigin: 'center', willChange: 'transform' }}
          >
            <path
              d={`M0 ${waterTop + 1} Q 12.5 ${waterTop + 4.4}, 25 ${waterTop + 1} T 50 ${waterTop + 1} T 75 ${waterTop + 1} T 100 ${waterTop + 1} T 125 ${waterTop + 1} T 150 ${waterTop + 1} T 175 ${waterTop + 1} T 200 ${waterTop + 1} V 104 H 0 Z`}
              fill={`url(#cup-grad-${uid})`}
            />
            <path
              d={`M0 ${waterTop + 1} Q 12.5 ${waterTop + 4.4}, 25 ${waterTop + 1} T 50 ${waterTop + 1} T 75 ${waterTop + 1} T 100 ${waterTop + 1} T 125 ${waterTop + 1} T 150 ${waterTop + 1} T 175 ${waterTop + 1} T 200 ${waterTop + 1}`}
              fill="none"
              stroke="rgba(255,255,255,0.82)"
              strokeWidth="1.6"
            />
          </g>
        </g>

        {/* Single unified crisp rim matching clipPath exactly */}
        <rect
          x="1.2"
          y="1.2"
          width="97.6"
          height="97.6"
          rx={cornerRadius - 1}
          ry={cornerRadius - 1}
          fill="none"
          stroke="var(--glass-rim)"
          strokeWidth="1.5"
        />
      </svg>

      {/* Center readable value */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: liftText ? 'flex-start' : 'center',
          padding: liftText ? `${Math.round(size * 0.16)}px 8px 8px` : 8,
          textAlign: 'center',
          pointerEvents: 'none',
        }}
      >
        <span
          className="tabular-nums"
          style={{
            fontSize: size > 100 ? 22 : 19,
            fontWeight: 700,
            color: overLiquid ? textOnFill : 'var(--ink-primary)',
            textShadow: overLiquid && tone === 'emerald' ? '0 1px 0 rgba(255,255,255,0.28)' : 'none',
            lineHeight: 1.08,
          }}
        >
          {valueText}
        </span>
        <span
          style={{
            fontSize: 11.5,
            fontWeight: 600,
            marginTop: 4,
            lineHeight: 1.1,
            color: overLiquid ? textOnFill : 'var(--ink-secondary)',
            textShadow: overLiquid && tone === 'emerald' ? '0 1px 0 rgba(255,255,255,0.22)' : 'none',
          }}
        >
          {label}
        </span>
      </div>
    </div>
  );
};
