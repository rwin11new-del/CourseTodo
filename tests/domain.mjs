import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import * as mock from '../src/domain/mock.ts'
import { createExam, deleteExam, sortExamsByTime, updateExam, validateExamInput } from '../src/domain/exams.ts'

const db = new DatabaseSync(':memory:')
const migrations = ['001_initial', '002_exams', '003_calendar_extras', '004_exam_types'].map(name =>
  readFileSync(new URL('../src-tauri/migrations/' + name + '.sql', import.meta.url), 'utf8'))
for (const sql of migrations.slice(0, 3)) db.exec(sql)
db.exec("INSERT INTO exams VALUES ('legacy','旧考试','2027-01-01','09:00','教室')")
db.exec(migrations[3])
const rows = table => db.prepare('SELECT * FROM ' + table + ' ORDER BY rowid').all().map(row => ({ ...row }))
assert.deepEqual(rows('exams'), [{ id: 'legacy', name: '旧考试', date: '2027-01-01',
  startTime: '09:00', location: '教室', type: '期末考试' }])
db.exec("DELETE FROM exams WHERE id='legacy'")
assert.deepEqual(rows('exam_types'), [{ name: '半期考试', builtin: 1 }, { name: '期末考试', builtin: 1 }])
assert.throws(() => db.exec("INSERT INTO exam_types VALUES ('月考',2)"), /constraint/i)
db.exec("INSERT INTO exam_types(name) VALUES ('月考')")
assert.deepEqual(rows('exam_types').at(-1), { name: '月考', builtin: 0 })
assert.equal(mock.mockPeriods.length, 12)
assert.deepEqual(rows('periods'), mock.mockPeriods)
for (const [table, data] of Object.entries({
  semesters: mock.mockSemesters, courses: mock.mockCourses, components: mock.mockComponents,
  sessions: mock.mockSessions, adjustments: mock.mockAdjustments, todoGroups: mock.mockGroups,
  todos: mock.mockTodos, reminders: mock.mockReminders, exams: mock.mockExams,
})) {
  const expected = data.map(item => {
    const keys = Object.keys(item)
    const values = Object.values(item).map(v => typeof v === 'boolean' ? Number(v) : v)
    db.prepare(`INSERT INTO ${table} (${keys}) VALUES (${keys.map(() => '?')})`).run(...values)
    return Object.fromEntries(keys.map((k, i) => [k, values[i]]))
  })
  assert.deepEqual(rows(table), expected)
}
const extra = { id: 'extra', name: '英语', date: '2028-02-29', startTime: '23:59', location: '' }
assert.ok(validateExamInput(extra))
db.prepare('INSERT INTO exams(id, name, date, startTime) VALUES (?, ?, ?, ?)')
  .run(extra.id, extra.name, extra.date, extra.startTime)
const added = createExam(mock.mockExams, extra)
assert.deepEqual(rows('exams'), added)
assert.throws(() => createExam(added, extra), /重复/)
for (const [key, value] of Object.entries({
  name: '  ', type: '  ', date: '2027-02-29', startTime: '24:00', location: null,
})) {
  const changes = { [key]: value }
  assert.equal(validateExamInput({ ...extra, ...changes }), false)
  assert.throws(() => updateExam(added, extra.id, changes), /无效/)
  assert.throws(() => db.prepare('UPDATE exams SET ' + key + ' = ?').run(value), /constraint failed/i)
}
const edited = updateExam(added, extra.id, { date: '2026-12-30', startTime: '08:30' })
db.exec("UPDATE exams SET date='2026-12-30', startTime='08:30' WHERE id='extra'")
assert.deepEqual(rows('exams'), edited)
assert.deepEqual(sortExamsByTime(edited).map(item => item.id),
  db.prepare('SELECT id FROM exams ORDER BY date, startTime').all().map(row => row.id))
assert.equal(edited.at(-1).id, extra.id)
assert.deepEqual(added.at(-1), { ...extra, type: '期末考试' })
db.exec("DELETE FROM exams WHERE id='extra'")
assert.deepEqual(deleteExam(edited, extra.id), mock.mockExams)
assert.deepEqual(rows('exams'), mock.mockExams)
assert.equal(edited.length, mock.mockExams.length + 1)

assert.deepEqual(db.prepare('SELECT id, firstPeriod FROM effectiveSessions ORDER BY id').all()
  .map(row => [row.id, row.firstPeriod]), [['a', 3], ['c', 7]])
for (const sql of [
  "UPDATE todos SET date='2027-02-29'",
  "UPDATE todos SET startTime='25:00' WHERE id='review'",
  "UPDATE todos SET endTime=NULL WHERE id='review'",
  "UPDATE sessions SET lastPeriod=0",
  "UPDATE sessions SET originalId='a' WHERE id='c'",
  "UPDATE adjustments SET date=NULL WHERE action='move'",
  "UPDATE reminders SET sessionId=NULL, todoId=NULL",
  "UPDATE reminders SET sessionId='a', todoId='read'",
]) assert.throws(() => db.exec(sql), /constraint failed/i)
db.exec('DELETE FROM semesters; DELETE FROM todoGroups')
assert.equal(rows('sessions').length, 0)
assert.equal(rows('adjustments').length, 0)
assert.equal(rows('reminders').length, 1)
assert.equal(rows('todos')[0].groupId, null)
assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), [])
db.close()

// SQLx wraps migrations in a transaction. A PRAGMA inside BEGIN cannot
// repair a misconfigured connection, so the migration must reject it.
for (const enabled of [false, true]) {
  const connection = new DatabaseSync(':memory:', { enableForeignKeyConstraints: enabled })
  connection.exec('BEGIN')
  if (enabled) {
    for (const sql of migrations) connection.exec(sql)
    connection.exec('COMMIT')
    assert.equal(connection.prepare('SELECT count(*) AS n FROM periods').get().n, 12)
  } else {
    assert.throws(() => connection.exec(migrations[0]), /CHECK constraint failed/)
    connection.exec('ROLLBACK')
  }
  connection.close()
}
