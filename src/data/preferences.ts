import { useLayoutEffect, useRef, useState } from 'react';
import type { PeriodTime } from './types';

// Keep existing string keys readable. Never write fallback values on mount.
export function usePreference<T>(key: string, fallback: T, decode: (raw: string) => T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? fallback : decode(raw);
    } catch {
      return fallback;
    }
  });
  const previous = useRef(value);
  useLayoutEffect(() => {
    if (previous.current === value) return;
    previous.current = value;
    try {
      window.localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    } catch {
      window.dispatchEvent(new Event('coursetodo-preference-error'));
    }
  }, [key, value]);
  return [value, setValue] as const;
}

export function readPeriods(raw: string, defaults: PeriodTime[]): PeriodTime[] {
  const saved = JSON.parse(raw);
  if (!Array.isArray(saved)) return defaults;
  const valid = (time: unknown) => typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  return defaults.map((item) => {
    const row = saved.find((p) => p?.period === item.period);
    return valid(row?.start) && valid(row?.end)
      ? { period: item.period, start: row.start, end: row.end }
      : item;
  });
}
