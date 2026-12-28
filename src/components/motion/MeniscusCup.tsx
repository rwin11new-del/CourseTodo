import React, { useEffect, useRef, useState } from 'react';

interface MeniscusCupProps {
  progress: number; // 0..100
  label: string;
  valueText: string;
  tone?: 'sky' | 'emerald';
  size?: number;
}

/**
 * Calm vessel progress cup with softened botanical sage/cobalt palette.
 * - Value and label stay locked at the exact geometric center of the cup.
 * - Idle state is completely still (no permanent looping wave animation);
 *   when `progress` changes, the liquid smoothly shifts to the new level and
 *   plays a brief gentle wave ripple (~1.2s) before settling to stillness.
 */
export const MeniscusCup: React.FC<MeniscusCupProps> = ({
  progress,
  label,
  valueText,
  tone = 'emerald',
  size = 104,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  const uid = React.useId().replace(/:/g, '');
  const prevProgressRef = useRef(clamped);
  const [waveActive, setWaveActive] = useState(false);

  useEffect(() => {
    if (prevProgressRef.current === clamped) return;
    prevProgressRef.current = clamped;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    setWaveActive(true);
    const timer = window.setTimeout(() => setWaveActive(false), 1200);
    return () => window.clearTimeout(timer);
  }, [clamped]);

  const waterTop = 100 - clamped;
  const cornerRadius = 20;
  const isEmpty = clamped === 0;
  const isFull = clamped === 100;

  // Softened, non-neon palette with high WCAG AA/AAA text contrast in both themes
  const frontColor = tone === 'emerald' ? '#7ecba0' : '#4c78ff';
  const backColor = tone === 'emerald' ? '#63b888' : '#3765f6';
  const gradTopOpacity = tone === 'emerald' ? '0.86' : '0.88';
  const gradBottomOpacity = tone === 'emerald' ? '0.96' : '0.96';
  const textOnFill = tone === 'emerald' ? '#103722' : '#ffffff';

  // Fixed-baseline repeating wave path translated smoothly by `waterTop`
  // so progress changes animate cleanly without snapping.
  const backWaveD =
    'M0 0 Q 12.5 -2.6, 25 0 T 50 0 T 75 0 T 100 0 T 125 0 T 150 0 T 175 0 T 200 0 V 112 H 0 Z';
  const frontWaveD =
    'M0 0.6 Q 12.5 3.0, 25 0.6 T 50 0.6 T 75 0.6 T 100 0.6 T 125 0.6 T 150 0.6 T 175 0.6 T 200 0.6 V 112 H 0 Z';
  const frontCrestD =
    'M0 0.6 Q 12.5 3.0, 25 0.6 T 50 0.6 T 75 0.6 T 100 0.6 T 125 0.6 T 150 0.6 T 175 0.6 T 200 0.6';

  const valueFontSize = size > 100 ? 19 : 18;
  const labelFontSize = 11.5;
  const valueY = 44;
  const labelY = 63;

  const levelTransition = 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1)';

  const renderTextPair = (valFill: string, lblFill: string) => (
    <>
      <text
        x="50"
        y={valueY}
        textAnchor="middle"
        dominantBaseline="central"
        fill={valFill}
        fontSize={valueFontSize}
        fontWeight="600"
        style={{ fontVariantNumeric: 'tabular-nums', fontFamily: 'var(--font-sans)' }}
      >
        {valueText}
      </text>
      <text
        x="50"
        y={labelY}
        textAnchor="middle"
        dominantBaseline="central"
        fill={lblFill}
        fontSize={labelFontSize}
        fontWeight="500"
        style={{ fontFamily: 'var(--font-sans)' }}
      >
        {label}
      </text>
    </>
  );

  return (
    <div
      className="meniscus-cup"
      data-wave-active={waveActive ? 'true' : 'false'}
      style={{
        position: 'relative',
        width: `clamp(${Math.round(size * 0.84)}px, 8.5vw, ${size}px)`,
        aspectRatio: '1 / 1',
        borderRadius: `${cornerRadius}%`,
        flexShrink: 0,
        background: 'var(--glass-subtle-bg)',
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
          <clipPath id={`cup-wave-clip-${uid}`}>
            <path d={frontWaveD} />
          </clipPath>
          <linearGradient id={`cup-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={frontColor} stopOpacity={gradTopOpacity} />
            <stop offset="100%" stopColor={frontColor} stopOpacity={gradBottomOpacity} />
          </linearGradient>
        </defs>

        <g clipPath={`url(#cup-clip-${uid})`}>
          {isFull ? (
            <>
              <rect x="0" y="0" width="100" height="100" fill={`url(#cup-grad-${uid})`} />
              <g style={{ pointerEvents: 'none' }}>
                {renderTextPair(textOnFill, textOnFill)}
              </g>
            </>
          ) : (
            <>
              {!isEmpty ? (
                <g style={{ transform: `translateY(${waterTop}px)`, transition: levelTransition }}>
                  <g className={waveActive ? 'meniscus-wave-back' : undefined}>
                    <path d={backWaveD} fill={backColor} fillOpacity="0.16" />
                  </g>
                </g>
              ) : null}

              {/* Dry-zone centered text */}
              <g style={{ pointerEvents: 'none' }}>
                {renderTextPair('var(--ink-primary)', 'var(--ink-secondary)')}
              </g>

              {!isEmpty ? (
                <g style={{ transform: `translateY(${waterTop}px)`, transition: levelTransition }}>
                  <g className={waveActive ? 'meniscus-wave-front' : undefined}>
                    <path d={frontWaveD} fill={`url(#cup-grad-${uid})`} />
                    <path
                      d={frontCrestD}
                      fill="none"
                      stroke="rgba(255,255,255,0.46)"
                      strokeWidth="1"
                    />
                    <g clipPath={`url(#cup-wave-clip-${uid})`}>
                      <g
                        className={waveActive ? 'meniscus-wave-front-inv' : undefined}
                        style={{ pointerEvents: 'none' }}
                      >
                        <g style={{ transform: `translateY(${-waterTop}px)`, transition: levelTransition }}>
                          {renderTextPair(textOnFill, textOnFill)}
                        </g>
                      </g>
                    </g>
                  </g>
                </g>
              ) : null}
            </>
          )}
        </g>

        <rect
          x="1.2"
          y="1.2"
          width="97.6"
          height="97.6"
          rx={cornerRadius - 1}
          ry={cornerRadius - 1}
          fill="none"
          stroke="var(--border-strong)"
          strokeWidth="1.2"
        />
      </svg>
    </div>
  );
};
