import type { Todo } from './types'

export interface ReminderSettings {
  enabled: boolean
  courseLeadMinutes: number
  todoLeadMinutes: number
}

export interface ReminderItem {
  key: string
  title: string
  time: string
  type: 'course' | 'todo'
}

type TodayCourse = Pick<Todo, 'id' | 'name'> & { startTime: string; date?: string }

// Caller records keys after delivery. All-day tasks use 09:00 local time.
export function dueReminders(courses: readonly TodayCourse[], todos: readonly Todo[],
  settings: ReminderSettings, now: Date, fired: ReadonlySet<string> = new Set()): ReminderItem[] {
  if (!settings.enabled) return []
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map(n => String(n).padStart(2, '0')).join('-')
  const result: ReminderItem[] = []
  const seen = new Set(fired)
  function check(type: ReminderItem['type'], item: TodayCourse | Todo, lead: number) {
    if (item.date !== undefined && item.date !== today) return
    const time = item.startTime ?? '09:00'
    const start = new Date(today + 'T' + time).getTime()
    const remaining = (start - now.getTime()) / 60000
    const key = [type, today, time, item.id].join(':')
    if (remaining >= 0 && remaining <= lead && !seen.has(key)) {
      seen.add(key)
      result.push({ key, title: item.name, time, type })
    }
  }
  for (const course of courses) check('course', course, settings.courseLeadMinutes)
  for (const todo of todos) if (!todo.completed) check('todo', todo, settings.todoLeadMinutes)
  return result
}
