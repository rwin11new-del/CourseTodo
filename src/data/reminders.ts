import type { ReminderSettings } from './types';

export const REMINDERS_STORAGE_KEY = 'course-todo.reminders.v1';

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: true,
  courseLeadMinutes: 15,
  todoLeadMinutes: 10,
  trayResident: true,
  autoStart: false,
};

interface StoredRemindersPayload {
  version: 1;
  settings: ReminderSettings;
  firedDate?: string;
  firedKeys?: string[];
}

export interface LoadedRemindersResult {
  settings: ReminderSettings;
  firedDate: string;
  firedKeys: string[];
  storageUnavailable: boolean;
  notice?: string;
}

export type SaveRemindersResult =
  | { ok: true }
  | { ok: false; error: 'unavailable' | 'quota' | 'unknown' };

function clampMinutes(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1440, Math.round(value)));
}

export function loadStoredReminders(todayIso: string): LoadedRemindersResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return {
        settings: DEFAULT_REMINDER_SETTINGS,
        firedDate: todayIso,
        firedKeys: [],
        storageUnavailable: true,
        notice: '浏览器本地存储不可用，提醒设置仅保留在本次会话',
      };
    }
    const raw = window.localStorage.getItem(REMINDERS_STORAGE_KEY);
    if (raw === null) {
      return {
        settings: DEFAULT_REMINDER_SETTINGS,
        firedDate: todayIso,
        firedKeys: [],
        storageUnavailable: false,
      };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {
        settings: DEFAULT_REMINDER_SETTINGS,
        firedDate: todayIso,
        firedKeys: [],
        storageUnavailable: false,
      };
    }
    const obj = parsed as Partial<StoredRemindersPayload>;
    const s = (obj.settings ?? obj) as Partial<ReminderSettings>;
    const settings: ReminderSettings = {
      enabled: typeof s.enabled === 'boolean' ? s.enabled : DEFAULT_REMINDER_SETTINGS.enabled,
      courseLeadMinutes: clampMinutes(s.courseLeadMinutes, DEFAULT_REMINDER_SETTINGS.courseLeadMinutes),
      todoLeadMinutes: clampMinutes(s.todoLeadMinutes, DEFAULT_REMINDER_SETTINGS.todoLeadMinutes),
      trayResident:
        typeof s.trayResident === 'boolean' ? s.trayResident : DEFAULT_REMINDER_SETTINGS.trayResident,
      autoStart: typeof s.autoStart === 'boolean' ? s.autoStart : DEFAULT_REMINDER_SETTINGS.autoStart,
    };

    const firedKeys =
      obj.firedDate === todayIso && Array.isArray(obj.firedKeys)
        ? obj.firedKeys.filter((k): k is string => typeof k === 'string')
        : [];

    return {
      settings,
      firedDate: todayIso,
      firedKeys,
      storageUnavailable: false,
    };
  } catch {
    return {
      settings: DEFAULT_REMINDER_SETTINGS,
      firedDate: todayIso,
      firedKeys: [],
      storageUnavailable: false,
    };
  }
}

export function saveStoredReminders(
  settings: ReminderSettings,
  firedDate: string,
  firedKeys: string[]
): SaveRemindersResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ok: false, error: 'unavailable' };
    }
    const payload: StoredRemindersPayload = {
      version: 1,
      settings: {
        enabled: Boolean(settings.enabled),
        courseLeadMinutes: clampMinutes(settings.courseLeadMinutes, DEFAULT_REMINDER_SETTINGS.courseLeadMinutes),
        todoLeadMinutes: clampMinutes(settings.todoLeadMinutes, DEFAULT_REMINDER_SETTINGS.todoLeadMinutes),
        trayResident: Boolean(settings.trayResident),
        autoStart: Boolean(settings.autoStart),
      },
      firedDate,
      firedKeys,
    };
    window.localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    return { ok: false, error: isQuota ? 'quota' : 'unknown' };
  }
}
