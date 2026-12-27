import assert from 'node:assert/strict'
import test from 'node:test'
import { validateTodoInput, createTodo, updateTodo, deleteTodo, createGroup, renameGroup,
  deleteGroup, detectTodoConflicts } from '../src/domain/todos.ts'
import { validateAdjustment, applyAdjustments, clearAdjustment, upsertAdjustment } from '../src/domain/adjustments.ts'
import { dueReminders } from '../src/domain/reminders.ts'

const date = '2026-12-27'
const all = Object.freeze({ id: 'a', name: '复习', date, groupId: 'g', completed: false,
  startTime: null, endTime: null })
const timed = { ...all, id: 'b', startTime: '09:00', endTime: '10:00' }

test('待办校验、完成与分组删除保留待办', () => {
  assert.ok(validateTodoInput(all) && validateTodoInput(timed))
  for (const patch of [{ name: ' ' }, { date: '2026-02-29' }, { startTime: '9:00' },
    { endTime: '24:00' }, { endTime: null }, { endTime: '09:00' }, { endTime: '08:59' }])
    assert.equal(validateTodoInput({ ...timed, ...patch }), false)
  const todos = createTodo([], all)
  assert.throws(() => createTodo(todos, all))
  assert.throws(() => updateTodo(todos, 'a', { startTime: '09:00' }))
  assert.equal(updateTodo(todos, 'a', { completed: true })[0].completed, true)
  assert.deepEqual(deleteTodo(todos, 'a'), [])
  const groups = createGroup([], { id: 'g', name: '作业' })
  assert.equal(renameGroup(groups, 'g', ' 练习 ')[0].name, '练习')
  assert.throws(() => renameGroup(groups, 'g', ' '))
  assert.deepEqual(deleteGroup(groups, 'g', todos), { groups: [], todos: [{ ...all, groupId: null }] })
  assert.equal(groups[0].name, '作业')
  assert.deepEqual(todos, [all])
})

test('全天双向冲突、跨节次、端点相邻、编辑排除自身', () => {
  const periods = [{ number: 1, startTime: '08:00', endTime: '08:45' },
    { number: 2, startTime: '08:55', endTime: '09:40' }]
  const c = { id: 'c', name: '数学', startPeriod: 1, endPeriod: 2 }
  const tomorrow = '2026-12-28'
  const ids = (candidate, exclude) => detectTodoConflicts(candidate, [c, { ...c, date: tomorrow }],
    [all, timed, { ...all, date: tomorrow }], periods, exclude).map(x => x.id)
  assert.deepEqual(ids(all), ['c', 'a', 'b'])
  assert.deepEqual(ids(timed, 'b'), ['c', 'a'])
  assert.deepEqual(ids({ ...timed, startTime: '09:40' }), ['a', 'b'])
  assert.deepEqual(ids({ ...timed, startTime: '10:00', endTime: '11:00' }), ['a'])
})

test('调课、停课、补课、覆盖和恢复', () => {
  const course = Object.freeze({ id: 's', courseId: 'c', componentId: 'p', date,
    firstPeriod: 1, lastPeriod: 2, location: 'A', origin: 'regular', originalId: null })
  const other = { ...course, id: 's2', firstPeriod: 5, lastPeriod: 6 }
  const key = { courseId: 'c', originalDate: date, sessionId: 's' }
  const target = { date: '2026-12-28', firstPeriod: 3, lastPeriod: 4, location: 'B' }
  const move = { ...key, action: 'move', ...target }
  assert.equal(validateAdjustment({ ...move, lastPeriod: 2 }), false)
  const changes = upsertAdjustment([], move)
  assert.deepEqual(applyAdjustments([course, other], changes), [{ ...course, ...target }, other])
  const cancel = upsertAdjustment(changes, { ...key, action: 'cancel' })
  assert.equal(cancel.length, 1)
  assert.deepEqual(applyAdjustments([course, other], cancel), [other])
  const makeup = upsertAdjustment(cancel, { ...move, action: 'makeup' })
  assert.deepEqual(applyAdjustments([course], makeup), [course, { ...course, ...target,
    id: 'makeup:s', origin: 'makeup', originalId: 's' }])
  assert.deepEqual(applyAdjustments([course], clearAdjustment(makeup, 'c', date)), [course])
})

test('本地提醒窗口、全天、去重、完成、过期和关闭', () => {
  const settings = { enabled: true, courseLeadMinutes: 10, todoLeadMinutes: 5 }
  const due = (time, fired, options = settings) => dueReminders([timed, timed],
    [all, timed, { ...all, id: 'done', completed: true }], options, new Date(date + 'T' + time), fired)
  assert.deepEqual(due('08:49'), [])
  assert.deepEqual(due('08:50').map(x => x.type), ['course'])
  const items = due('08:55')
  assert.deepEqual(items.map(x => x.type), ['course', 'todo', 'todo'])
  assert.deepEqual(due('08:59', new Set(items.map(x => x.key))), [])
  assert.deepEqual(due('09:00:01'), [])
  assert.deepEqual(due('08:56', undefined, { ...settings, enabled: false }), [])
})
