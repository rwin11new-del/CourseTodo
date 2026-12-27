import type { TodoItem } from './types';
import { isValidIsoDate } from './exams';

export const TODOS_STORAGE_KEY = 'course-todo.todos.v1';
export const DEFAULT_FALLBACK_GROUP = '未分组';

export interface StoredTodosState {
  version: 1;
  groups: string[];
  todos: TodoItem[];
}

export interface LoadedTodosResult {
  groups: string[];
  todos: TodoItem[];
  source: 'stored' | 'fallback';
  storageUnavailable: boolean;
  repaired: boolean;
  notice?: string;
}

export type SaveTodosResult =
  | { ok: true }
  | { ok: false; error: 'unavailable' | 'quota' | 'unknown' };

const TIME_HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function probeLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probeKey = '__course_todo_todos_probe__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function normalizeTodoGroups(rawGroups: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const g of rawGroups) {
    const trimmed = g.trim();
    if (!trimmed || trimmed === '全部' || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

function isValidTodo(raw: unknown): raw is TodoItem {
  if (!raw || typeof raw !== 'object') return false;
  const r = raw as Record<string, unknown>;
  if (
    typeof r.id !== 'string' ||
    r.id.trim().length === 0 ||
    typeof r.title !== 'string' ||
    r.title.trim().length === 0 ||
    typeof r.group !== 'string' ||
    typeof r.date !== 'string' ||
    !isValidIsoDate(r.date) ||
    typeof r.allDay !== 'boolean' ||
    typeof r.done !== 'boolean'
  ) {
    return false;
  }
  if (!r.allDay) {
    if (
      typeof r.startTime !== 'string' ||
      !TIME_HHMM_RE.test(r.startTime) ||
      typeof r.endTime !== 'string' ||
      !TIME_HHMM_RE.test(r.endTime)
    ) {
      return false;
    }
  }
  return true;
}

export function loadStoredTodos(
  fallbackGroups: string[],
  fallbackTodos: TodoItem[]
): LoadedTodosResult {
  const cleanFallbackGroups = normalizeTodoGroups(fallbackGroups);
  const safeFallbackGroups =
    cleanFallbackGroups.length > 0 ? cleanFallbackGroups : [DEFAULT_FALLBACK_GROUP];

  const storage = probeLocalStorage();
  if (!storage) {
    return {
      groups: safeFallbackGroups,
      todos: fallbackTodos,
      source: 'fallback',
      storageUnavailable: true,
      repaired: false,
      notice: '浏览器本地存储不可用，待办更改仅保留在本次会话',
    };
  }

  try {
    const raw = storage.getItem(TODOS_STORAGE_KEY);
    if (raw === null) {
      return {
        groups: safeFallbackGroups,
        todos: fallbackTodos,
        source: 'fallback',
        storageUnavailable: false,
        repaired: false,
      };
    }

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {
        groups: safeFallbackGroups,
        todos: fallbackTodos,
        source: 'fallback',
        storageUnavailable: false,
        repaired: true,
        notice: '本地待办数据格式异常，已恢复默认待办',
      };
    }

    const obj = parsed as Partial<StoredTodosState>;
    const rawGroups = Array.isArray(obj.groups)
      ? obj.groups.filter((g): g is string => typeof g === 'string')
      : [];
    const groups = normalizeTodoGroups(rawGroups);
    const rawTodos = Array.isArray(obj.todos) ? obj.todos : [];

    const seenIds = new Set<string>();
    const todos: TodoItem[] = [];
    let dropped = 0;

    for (const item of rawTodos) {
      if (!isValidTodo(item)) {
        dropped += 1;
        continue;
      }
      const id = item.id.trim();
      if (seenIds.has(id)) {
        dropped += 1;
        continue;
      }
      seenIds.add(id);
      const groupName = item.group.trim() || DEFAULT_FALLBACK_GROUP;
      if (!groups.includes(groupName)) {
        groups.push(groupName);
      }
      todos.push({
        id,
        title: item.title.trim(),
        group: groupName,
        date: item.date.trim(),
        allDay: item.allDay,
        startTime: item.allDay ? undefined : item.startTime,
        endTime: item.allDay ? undefined : item.endTime,
        note: typeof item.note === 'string' && item.note.trim() ? item.note.trim() : undefined,
        done: item.done,
        doneAt: typeof item.doneAt === 'string' && item.doneAt.trim() ? item.doneAt.trim() : undefined,
      });
    }

    const finalGroups = groups.length > 0 ? groups : [DEFAULT_FALLBACK_GROUP];

    return {
      groups: finalGroups,
      todos,
      source: 'stored',
      storageUnavailable: false,
      repaired: dropped > 0,
      notice: dropped > 0 ? `本地待办已自动修复（忽略 ${dropped} 条无效记录）` : undefined,
    };
  } catch {
    return {
      groups: safeFallbackGroups,
      todos: fallbackTodos,
      source: 'fallback',
      storageUnavailable: false,
      repaired: true,
      notice: '本地待办读取失败，已恢复默认待办',
    };
  }
}

export function saveStoredTodos(state: {
  groups: string[];
  todos: TodoItem[];
}): SaveTodosResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ok: false, error: 'unavailable' };
    }
    const payload: StoredTodosState = {
      version: 1,
      groups: normalizeTodoGroups(state.groups),
      todos: state.todos,
    };
    window.localStorage.setItem(TODOS_STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    return { ok: false, error: isQuota ? 'quota' : 'unknown' };
  }
}

export function createTodoId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `td-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `td-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export type BatchWeekParity = 'all' | 'odd' | 'even';

export const MAX_BATCH_TODOS = 1000;

/**
 * Generates civil ISO dates matching startDate..endDate, week parity
 * (week containing startDate's Monday = week 1 / odd), and ISO weekdays (1..7).
 */
export function generateBatchTodoDates(config: {
  startDate: string;
  endDate: string;
  parity: BatchWeekParity;
  weekdays: number[];
}): string[] {
  if (!isValidIsoDate(config.startDate) || !isValidIsoDate(config.endDate)) return [];
  if (config.endDate < config.startDate || config.weekdays.length === 0) return [];

  const toUtc = (iso: string) => {
    const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
    return Date.UTC(y, (m || 1) - 1, d || 1);
  };
  const isoWeekdayUtc = (ms: number) => {
    const wd = new Date(ms).getUTCDay();
    return wd === 0 ? 7 : wd;
  };
  const fmtUtc = (ms: number) => {
    const d = new Date(ms);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  };

  const startMs = toUtc(config.startDate);
  const endMs = toUtc(config.endDate);
  const startMonMs = startMs - (isoWeekdayUtc(startMs) - 1) * 86_400_000;
  const weekdaySet = new Set(config.weekdays);
  const out: string[] = [];

  for (let t = startMs; t <= endMs; t += 86_400_000) {
    const weekIdx = Math.floor((t - startMonMs) / (7 * 86_400_000)) + 1;
    if (config.parity === 'odd' && weekIdx % 2 !== 1) continue;
    if (config.parity === 'even' && weekIdx % 2 !== 0) continue;
    if (!weekdaySet.has(isoWeekdayUtc(t))) continue;
    out.push(fmtUtc(t));
    if (out.length > MAX_BATCH_TODOS + 1) break;
  }

  return out;
}
