import React, { useEffect, useRef, useState } from 'react';

interface OdometerNumberProps {
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Rule 9.1: Elastic tabular-nums odometer display with subtle blur-to-focus.
 */
export const OdometerNumber: React.FC<OdometerNumberProps> = ({
  value,
  decimals = 0,
  suffix = '',
  className = '',
  style,
}) => {
  const [rolling, setRolling] = useState(false);
  const prevRef = useRef(value);

  useEffect(() => {
    if (prevRef.current !== value) {
      prevRef.current = value;
      setRolling(true);
      const t = window.setTimeout(() => setRolling(false), 180);
      return () => window.clearTimeout(t);
    }
  }, [value]);

  const formatted = value.toFixed(decimals);

  return (
    <span
      className={`kpi-odometer ${rolling ? 'is-rolling' : ''} ${className}`}
      style={style}
    >
      <span>{formatted}</span>
      {suffix ? (
        <span style={{ fontSize: '0.46em', fontWeight: 600, marginLeft: 3, opacity: 0.72 }}>
          {suffix}
        </span>
      ) : null}
    </span>
  );
};
