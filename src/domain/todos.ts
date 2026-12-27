import type { Period, Todo, TodoGroup } from './types'

export type TodoInput = Omit<Todo, 'id'>

export function validDate(date: string) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  const day = new Date(date + 'T00:00:00Z')
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === date
}

const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/
export function validateTodoInput({ name, date, startTime, endTime }: TodoInput): boolean {
  return typeof name === 'string' && !!name.trim() && validDate(date) &&
    ((startTime === null && endTime === null) ||
      (typeof startTime === 'string' && typeof endTime === 'string' &&
       clock.test(startTime) && clock.test(endTime) && startTime < endTime))
}

function checked(todo: TodoInput & { id: string }): Todo {
  if (!validateTodoInput(todo)) throw new Error('待办信息无效')
  return { ...todo, name: todo.name.trim() } as Todo
}

export function createTodo(todos: readonly Todo[], todo: Todo): Todo[] {
  if (todos.some(t => t.id === todo.id)) throw new Error('待办 ID 重复')
  return [...todos, checked(todo)]
}

export function updateTodo(todos: readonly Todo[], id: string, changes: Partial<TodoInput>) {
  return todos.map(t => t.id === id ? checked({ ...t, ...changes, id }) : t)
}

export function deleteTodo(todos: readonly Todo[], id: string) {
  return todos.filter(t => t.id !== id)
}

function groupName(name: string) {
  if (!name.trim()) throw new Error('分组名称不能为空')
  return name.trim()
}

export function createGroup(groups: readonly TodoGroup[], group: TodoGroup) {
  if (groups.some(g => g.id === group.id)) throw new Error('分组 ID 重复')
  return [...groups, { ...group, name: groupName(group.name) }]
}

export function renameGroup(groups: readonly TodoGroup[], id: string, name: string) {
  return groups.map(g => g.id === id ? { ...g, name: groupName(name) } : g)
}

export function deleteGroup(groups: readonly TodoGroup[], id: string, todos: readonly Todo[]) {
  return {
    groups: groups.filter(g => g.id !== id),
    todos: todos.map(t => t.groupId === id ? { ...t, groupId: null } : t),
  }
}

type CourseSlot = { id: string; name: string; date?: string; location?: string | null } &
  ({ startPeriod: number; endPeriod: number } | { firstPeriod: number; lastPeriod: number })

export interface Conflict {
  id: string
  kind: 'course' | 'todo'
  title: string
  timeRange: string
  detail: string
}

// Undated courses must already be filtered by weekday and teaching week.
// Zero-padded HH:mm strings sort in minute order. Touching endpoints are free.
export function detectTodoConflicts(candidate: TodoInput, courses: readonly CourseSlot[],
  todos: readonly Todo[], periods: readonly Period[], excludeId?: string): Conflict[] {
  const conflicts: Conflict[] = []
  function add(kind: Conflict['kind'], id: string, title: string,
    start: string | null, end: string | null, detail: string) {
    if (start && end && candidate.startTime && candidate.endTime &&
      (candidate.startTime >= end || candidate.endTime <= start)) return
    conflicts.push({ id, kind, title, timeRange: start ? start + '–' + end : '全天', detail })
  }
  for (const c of courses) {
    if (c.date !== undefined && c.date !== candidate.date) continue
    const first = 'startPeriod' in c ? c.startPeriod : c.firstPeriod
    const last = 'endPeriod' in c ? c.endPeriod : c.lastPeriod
    const start = periods.find(p => p.number === first)?.startTime
    const end = periods.find(p => p.number === last)?.endTime
    if (start && end) add('course', c.id, c.name, start, end, c.location ?? '')
  }
  for (const t of todos) {
    if (t.date === candidate.date && t.id !== excludeId)
      add('todo', t.id, t.name, t.startTime, t.endTime, t.completed ? '已完成' : '待办')
  }
  return conflicts
}
