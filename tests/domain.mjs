import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { createExam, deleteExam, sortExamsByTime, updateExam, validateExamInput } from '../src/domain/exams.ts'

// Test-only fixtures (never bundled into app runtime)
const fixtureExams = [
  { id: 'exam-en', type: '半期考试', name: '大学英语', date: '2026-12-20', startTime: '09:00', location: '北教楼 201' },
  { id: 'exam-math', type: '期末考试', name: '高等数学', date: '2026-12-30', startTime: '09:00', location: '南教楼 302' },
  { id: 'exam-physics', type: '期末考试', name: '大学物理', date: '2027-01-05', startTime: '14:00', location: '理学楼 105' },
  { id: 'exam-cs', type: '期末考试', name: '计算机基础', date: '2027-01-12', startTime: '08:30', location: '实验楼第三机房' },
]
const fixtureSemesters = [
  { id: 'spring', name: '2027 春季', firstMonday: '2027-03-01', weeks: 18 },
]
const fixtureCourses = [
  { id: 'math', semesterId: 'spring', name: '高等数学', credits: 4 },
  { id: 'physics', semesterId: 'spring', name: '大学物理', credits: 3 },
  { id: 'art', semesterId: 'spring', name: '艺术通识', credits: 1 },
]
const fixtureComponents = [
  { id: 'lecture', courseId: 'math', kind: 'theory', teacher: null, weeksText: '第1周', hours: 2, platform: null },
  { id: 'experiment', courseId: 'physics', kind: 'lab', teacher: null, weeksText: '第1周', hours: 2, platform: null },
  { id: 'remote', courseId: 'art', kind: 'online', teacher: null, weeksText: '1-8周', hours: 16, platform: '在线课堂' },
]
const fixtureSessions = [
  { id: 'a', componentId: 'lecture', date: '2027-03-01', firstPeriod: 1, lastPeriod: 2, location: 'A101', origin: 'regular', originalId: null },
  { id: 'b', componentId: 'experiment', date: '2027-03-02', firstPeriod: 5, lastPeriod: 6, location: 'B201', origin: 'regular', originalId: null },
  { id: 'c', componentId: 'experiment', date: '2027-03-04', firstPeriod: 7, lastPeriod: 8, location: 'B201', origin: 'makeup', originalId: 'b' },
]
const fixtureAdjustments = [
  { sessionId: 'a', action: 'move', date: '2027-03-01', firstPeriod: 3, lastPeriod: 4, location: 'A102' },
  { sessionId: 'b', action: 'cancel', date: null, firstPeriod: null, lastPeriod: null, location: null },
]
const fixtureGroups = [{ id: 'study', name: '学习' }]
const fixtureTodos = [
  { id: 'read', name: '预习', groupId: 'study', date: '2027-03-01', startTime: null, endTime: null, completed: false },
  { id: 'review', name: '复习', groupId: null, date: '2027-03-01', startTime: '14:00', endTime: '15:00', completed: false },
]
const fixtureReminders = [
  { id: 'r1', sessionId: 'a', todoId: null, minutesBefore: 10, enabled: true },
  { id: 'r2', sessionId: null, todoId: 'review', minutesBefore: 5, enabled: false },
]
const fixturePeriods = [
  { number: 1, startTime: '08:00', endTime: '08:45' },
  { number: 2, startTime: '08:50', endTime: '09:35' },
  { number: 3, startTime: '10:05', endTime: '10:50' },
  { number: 4, startTime: '10:55', endTime: '11:40' },
  { number: 5, startTime: '13:30', endTime: '14:15' },
  { number: 6, startTime: '14:20', endTime: '15:05' },
  { number: 7, startTime: '15:35', endTime: '16:20' },
  { number: 8, startTime: '16:25', endTime: '17:10' },
  { number: 9, startTime: '18:30', endTime: '19:15' },
  { number: 10, startTime: '19:20', endTime: '20:05' },
  { number: 11, startTime: '20:10', endTime: '20:55' },
  { number: 12, startTime: '21:00', endTime: '21:45' },
]

const db = new DatabaseSync(':memory:')
const migrations = [
  '001_initial', '002_exams', '003_calendar_extras', '004_exam_types',
  '005_holiday_predictions', '006_exam_extended_fields',
].map(name =>
  readFileSync(new URL('../src-tauri/migrations/' + name + '.sql', import.meta.url), 'utf8'))
for (const sql of migrations.slice(0, 3)) db.exec(sql)
db.exec("INSERT INTO exams VALUES ('legacy','旧考试','2027-01-01','09:00','教室')")
for (const sql of migrations.slice(3)) db.exec(sql)
const examText = {
  seatNumber: '007', academicYear: '2027-2028', term: '1', courseCode: 'EN01',
  examName: '2027-2028-1集中考试', campus: '南校区', note: '', classInfo: '英语一班',
  college: '外国语学院', examMode: '闭卷', retakeFlag: '否',
}
const extension = { endTime: '11:00', deadlineDate: '2028-02-29', deadlineTime: '11:30', ...examText }
const nullFields = Object.fromEntries(Object.keys(extension).map(key => [key, null]))
const examRow = exam => ({ ...nullFields, ...exam })
const rows = table => db.prepare('SELECT * FROM ' + table + ' ORDER BY rowid').all().map(row => ({ ...row }))
assert.deepEqual(rows('exams'), [{ id: 'legacy', name: '旧考试', date: '2027-01-01',
  startTime: '09:00', location: '教室', type: '期末考试', ...nullFields }])
db.exec("DELETE FROM exams WHERE id='legacy'")
assert.deepEqual(rows('exam_types'), [{ name: '半期考试', builtin: 1 }, { name: '期末考试', builtin: 1 }])
assert.throws(() => db.exec("INSERT INTO exam_types VALUES ('月考',2)"), /constraint/i)
db.exec("INSERT INTO exam_types(name) VALUES ('月考')")
assert.deepEqual(rows('exam_types').at(-1), { name: '月考', builtin: 0 })
assert.equal(fixturePeriods.length, 12)
assert.deepEqual(rows('periods'), fixturePeriods)
for (const [table, data] of Object.entries({
  semesters: fixtureSemesters, courses: fixtureCourses, components: fixtureComponents,
  sessions: fixtureSessions, adjustments: fixtureAdjustments, todoGroups: fixtureGroups,
  todos: fixtureTodos, reminders: fixtureReminders, exams: fixtureExams,
})) {
  const expected = data.map(item => {
    const keys = Object.keys(item)
    const values = Object.values(item).map(v => typeof v === 'boolean' ? Number(v) : v)
    db.prepare(`INSERT INTO ${table} (${keys}) VALUES (${keys.map(() => '?')})`).run(...values)
    return Object.fromEntries(keys.map((k, i) => [k, values[i]]))
  })
  assert.deepEqual(rows(table), table === 'exams' ? expected.map(examRow) : expected)
}
const extra = { id: 'extra', name: '英语', date: '2028-02-29', startTime: '23:59', location: '' }
assert.ok(validateExamInput(extra))
db.prepare('INSERT INTO exams(id, name, date, startTime) VALUES (?, ?, ?, ?)')
  .run(extra.id, extra.name, extra.date, extra.startTime)
const added = createExam(fixtureExams, extra)
assert.deepEqual(rows('exams'), added.map(examRow))
const full = { ...extra, startTime: '09:00', type: '集中考试', ...extension }
assert.ok(validateExamInput(full))
const created = createExam([], full)
assert.deepEqual(created, [full])
assert.deepEqual(updateExam(created, full.id, { seatNumber: '008' }), [{ ...full, seatNumber: '008' }])
assert.deepEqual(updateExam([extra], extra.id, full), [full])
for (const key of Object.keys(examText)) {
  assert.equal(validateExamInput({ ...full, [key]: 42 }), false)
  assert.throws(() => createExam([], { ...full, [key]: null }), /无效/)
}
db.prepare(`UPDATE exams SET ${Object.keys(extension).map(key => key + ' = ?')} WHERE id='extra'`)
  .run(...Object.values(extension))
assert.deepEqual(rows('exams').at(-1), { ...added.at(-1), ...extension })
db.exec(`UPDATE exams SET ${Object.keys(extension).map(key => key + ' = NULL')} WHERE id='extra'`)
assert.throws(() => createExam(added, extra), /重复/)
for (const [key, value] of Object.entries({
  name: '  ', type: '  ', date: '2027-02-29', startTime: '24:00', location: null,
  endTime: '25:00', deadlineTime: '9:00', deadlineDate: '2027-02-29',
})) {
  const changes = { [key]: value }
  assert.equal(validateExamInput({ ...extra, ...changes }), false)
  assert.throws(() => updateExam(added, extra.id, changes), /无效/)
  assert.throws(() => db.prepare('UPDATE exams SET ' + key + ' = ?').run(value), /constraint failed/i)
}
const edited = updateExam(added, extra.id, { date: '2026-12-30', startTime: '08:30' })
db.exec("UPDATE exams SET date='2026-12-30', startTime='08:30' WHERE id='extra'")
assert.deepEqual(rows('exams'), edited.map(examRow))
assert.deepEqual(sortExamsByTime(edited).map(item => item.id),
  db.prepare('SELECT id FROM exams ORDER BY date, startTime').all().map(row => row.id))
assert.equal(edited.at(-1).id, extra.id)
assert.deepEqual(added.at(-1), { ...extra, type: '期末考试' })
db.exec("DELETE FROM exams WHERE id='extra'")
assert.deepEqual(deleteExam(edited, extra.id), fixtureExams)
assert.deepEqual(rows('exams'), fixtureExams.map(examRow))
assert.equal(edited.length, fixtureExams.length + 1)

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
