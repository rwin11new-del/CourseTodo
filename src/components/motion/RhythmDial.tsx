import React, { useEffect, useState } from 'react';
import { Wind, Timer } from '../icons';
import type { CourseItem, PeriodTime } from '../../data/types';
import { formatPeriodRange, toMinutes } from '../../data/schedule';

interface RhythmDialProps {
  todayCourses: CourseItem[];
  periods: PeriodTime[];
}

const BREATH_PHASES = [
  { label: '吸气', seconds: 4, scale: 1.24 },
  { label: '屏息', seconds: 4, scale: 1.24 },
  { label: '呼气', seconds: 6, scale: 0.86 },
];

/**
 * Rule 9.3: Minimal 24h glass dial (zero particle clutter) showing today's
 * class arcs, with one-tap toggle into a calm 4-4-6 breathing reset tool.
 */
export const RhythmDial: React.FC<RhythmDialProps> = ({ todayCourses, periods }) => {
  const [mode, setMode] = useState<'dial' | 'breath'>('dial');
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [remain, setRemain] = useState(BREATH_PHASES[0].seconds);

  useEffect(() => {
    if (mode !== 'breath') return;
    const timer = window.setInterval(() => {
      setRemain((prev) => {
        if (prev > 1) return prev - 1;
        setPhaseIdx((p) => {
          const next = (p + 1) % BREATH_PHASES.length;
          return next;
        });
        return BREATH_PHASES[(phaseIdx + 1) % BREATH_PHASES.length].seconds;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mode, phaseIdx]);

  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nowAngle = (nowMinutes / 1440) * 360 - 90;

  const r = 64;
  const cx = 84;
  const cy = 84;

  const arcPath = (startMin: number, endMin: number) => {
    const a1 = ((startMin / 1440) * 360 - 90) * (Math.PI / 180);
    const a2 = ((endMin / 1440) * 360 - 90) * (Math.PI / 180);
    const x1 = cx + r * Math.cos(a1);
    const y1 = cy + r * Math.sin(a1);
    const x2 = cx + r * Math.cos(a2);
    const y2 = cy + r * Math.sin(a2);
    const large = endMin - startMin > 720 ? 1 : 0;
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  };

  const currentPhase = BREATH_PHASES[phaseIdx];

  return (
    <div className="prism-glass-panel">
      <div className="section-head" style={{ paddingBottom: 6 }}>
        <span className="section-title">
          {mode === 'dial' ? '24h 节次表镜' : '4-4-6 呼吸复位'}
        </span>
        <button
          type="button"
          className="btn-glass"
          style={{ height: 30, padding: '0 10px', fontSize: 12 }}
          onClick={() => {
            setMode((m) => (m === 'dial' ? 'breath' : 'dial'));
            setPhaseIdx(0);
            setRemain(BREATH_PHASES[0].seconds);
          }}
        >
          {mode === 'dial' ? (
            <>
              <Wind size={13} strokeWidth={1.9} />
              <span>呼吸</span>
            </>
          ) : (
            <>
              <Timer size={13} strokeWidth={1.9} />
              <span>表镜</span>
            </>
          )}
        </button>
      </div>

      <div
        className="prism-glass-panel-inner"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '10px 8px 14px',
          minHeight: 190,
        }}
      >
        {mode === 'dial' ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
            <svg
              viewBox="0 0 168 168"
              style={{ width: 'clamp(138px, 14vw, 176px)', aspectRatio: '1 / 1', height: 'auto', display: 'block' }}
              aria-label="24小时课程分布表镜"
            >
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke="var(--border-subtle)"
                strokeWidth="12"
              />
              {todayCourses.map((c) => {
                if (c.isUnscheduled) return null;
                const rng = formatPeriodRange(c.startPeriod, c.endPeriod, periods);
                const stroke =
                  c.type === 'lab'
                    ? 'var(--emerald)'
                    : c.type === 'computer'
                      ? 'var(--indigo)'
                      : c.type === 'practice'
                        ? 'var(--amber)'
                        : 'var(--accent)';
                return (
                  <path
                    key={c.id}
                    d={arcPath(toMinutes(rng.start), toMinutes(rng.end))}
                    fill="none"
                    stroke={stroke}
                    strokeWidth="12"
                    strokeLinecap="round"
                  />
                );
              })}
              {/* Current time needle */}
              <circle
                cx={cx + r * Math.cos((nowAngle * Math.PI) / 180)}
                cy={cy + r * Math.sin((nowAngle * Math.PI) / 180)}
                r="5.5"
                fill="var(--ink-primary)"
                stroke="var(--surface-sheet)"
                strokeWidth="2"
              />
              <text
                x={cx}
                y={cy - 4}
                textAnchor="middle"
                fill="var(--ink-primary)"
                fontSize="20"
                fontWeight="700"
                className="tabular-nums"
              >
                {`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`}
              </text>
              <text
                x={cx}
                y={cy + 16}
                textAnchor="middle"
                fill="var(--ink-muted)"
                fontSize="12"
                fontWeight="500"
              >
                {todayCourses.length > 0 ? `${todayCourses.length} 门课` : '无课日'}
              </text>
            </svg>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
            <div
              className="breath-orb"
              style={{
                width: 108,
                height: 108,
                borderRadius: '50%',
                transform: `scale(${currentPhase.scale})`,
                background:
                  'radial-gradient(circle at 32% 28%, rgba(167,243,208,0.85), rgba(16,185,129,0.48) 58%, rgba(14,165,233,0.34))',
                boxShadow: '0 16px 34px -10px rgba(16,185,129,0.42), inset 0 1.5px 0 rgba(255,255,255,0.75)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink-primary)' }}>
                {currentPhase.label}
              </span>
              <span
                className="tabular-nums"
                style={{ fontSize: 22, fontWeight: 700, color: 'var(--ink-primary)', marginTop: 2 }}
              >
                {remain}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
