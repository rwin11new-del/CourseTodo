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
 * - Value and label are ALWAYS locked at the exact geometric center of the cup
 *   (no floating up, no sinking down, no opaque backdrop box).
 * - Uses dual-layer wave clipping with counter-translated text so the dry part
 *   of every glyph renders in `var(--ink-primary)` / `var(--ink-secondary)` and
 *   the submerged part cleanly switches to high-contrast fill ink (`#0e3b20` for
 *   emerald, `#ffffff` for cobalt sky) right along the moving curved waterline.
 */
export const MeniscusCup: React.FC<MeniscusCupProps> = ({
  progress,
  label,
  valueText,
  tone = 'emerald',
  size = 108,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  const uid = React.useId().replace(/:/g, '');
  const waterTop = 100 - clamped;
  const cornerRadius = 26;
  const isEmpty = clamped === 0;
  const isFull = clamped === 100;

  const frontColor = tone === 'emerald' ? '#70fc8e' : '#2849c8';
  const backColor = tone === 'emerald' ? '#4be86d' : '#3765f6';
  const gradTopOpacity = tone === 'emerald' ? '0.84' : '0.92';
  const gradBottomOpacity = tone === 'emerald' ? '0.96' : '0.98';
  const textOnFill = tone === 'emerald' ? '#0e3b20' : '#ffffff';

  // Exact repeating wave path spanning x = 0..200 so a 100-unit translate loops seamlessly.
  const backWaveD = `M0 ${waterTop} Q 12.5 ${waterTop - 3.4}, 25 ${waterTop} T 50 ${waterTop} T 75 ${waterTop} T 100 ${waterTop} T 125 ${waterTop} T 150 ${waterTop} T 175 ${waterTop} T 200 ${waterTop} V 104 H 0 Z`;
  const frontWaveD = `M0 ${waterTop + 0.8} Q 12.5 ${waterTop + 4.0}, 25 ${waterTop + 0.8} T 50 ${waterTop + 0.8} T 75 ${waterTop + 0.8} T 100 ${waterTop + 0.8} T 125 ${waterTop + 0.8} T 150 ${waterTop + 0.8} T 175 ${waterTop + 0.8} T 200 ${waterTop + 0.8} V 104 H 0 Z`;
  const frontCrestD = `M0 ${waterTop + 0.8} Q 12.5 ${waterTop + 4.0}, 25 ${waterTop + 0.8} T 50 ${waterTop + 0.8} T 75 ${waterTop + 0.8} T 100 ${waterTop + 0.8} T 125 ${waterTop + 0.8} T 150 ${waterTop + 0.8} T 175 ${waterTop + 0.8} T 200 ${waterTop + 0.8}`;

  const valueFontSize = size > 100 ? 19.5 : 18.5;
  const labelFontSize = 11;
  const valueY = 44.5;
  const labelY = 63.5;

  const renderTextPair = (valFill: string, lblFill: string) => (
    <>
      <text
        x="50"
        y={valueY}
        textAnchor="middle"
        dominantBaseline="central"
        fill={valFill}
        fontSize={valueFontSize}
        fontWeight="700"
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
        fontWeight="600"
        style={{ fontFamily: 'var(--font-sans)' }}
      >
        {label}
      </text>
    </>
  );

  return (
    <div
      className="meniscus-cup"
      style={{
        position: 'relative',
        width: `clamp(${Math.round(size * 0.84)}px, 9.5vw, ${size}px)`,
        aspectRatio: '1 / 1',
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
          <clipPath id={`cup-wave-clip-${uid}`}>
            <path d={frontWaveD} />
          </clipPath>
          <linearGradient id={`cup-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={frontColor} stopOpacity={gradTopOpacity} />
            <stop offset="100%" stopColor={frontColor} stopOpacity={gradBottomOpacity} />
          </linearGradient>
          <linearGradient id={`cup-tint-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgba(255,255,255,0.18)" />
            <stop offset="55%" stopColor="rgba(255,255,255,0.03)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.12)" />
          </linearGradient>
        </defs>

        {/* Unified translucent interior + true 0%/100% endpoints + clipped animated waves */}
        <g clipPath={`url(#cup-clip-${uid})`}>
          <rect x="0" y="0" width="100" height="100" fill={`url(#cup-tint-${uid})`} />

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
                /* Back gentle wave (soft so dry text above front crest keeps >= 5.0:1 contrast) */
                <g className="meniscus-wave-back" style={{ willChange: 'transform' }}>
                  <path d={backWaveD} fill={backColor} fillOpacity="0.10" />
                </g>
              ) : null}

              {/* Dry-zone centered text (visible above the front liquid wave) */}
              <g style={{ pointerEvents: 'none' }}>
                {renderTextPair('var(--ink-primary)', 'var(--ink-secondary)')}
              </g>

              {!isEmpty ? (
                /* Front meniscus wave + submerged high-contrast text clipped seamlessly to the wave */
                <g className="meniscus-wave-front" style={{ willChange: 'transform' }}>
                  <path d={frontWaveD} fill={`url(#cup-grad-${uid})`} />
                  <path
                    d={frontCrestD}
                    fill="none"
                    stroke="rgba(255,255,255,0.62)"
                    strokeWidth="1.2"
                  />
                  <g clipPath={`url(#cup-wave-clip-${uid})`}>
                    <g className="meniscus-wave-front-inv" style={{ willChange: 'transform', pointerEvents: 'none' }}>
                      {renderTextPair(textOnFill, textOnFill)}
                    </g>
                  </g>
                </g>
              ) : null}
            </>
          )}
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
    </div>
  );
};
