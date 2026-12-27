import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import * as mock from '../src/domain/mock.ts'

const db = new DatabaseSync(':memory:')
db.exec(readFileSync(new URL('../src-tauri/migrations/001_initial.sql', import.meta.url), 'utf8'))
const rows = table => db.prepare('SELECT * FROM ' + table + ' ORDER BY rowid').all().map(row => ({ ...row }))
assert.equal(mock.mockPeriods.length, 12)
assert.deepEqual(rows('periods'), mock.mockPeriods)
for (const [table, data] of Object.entries({
  semesters: mock.mockSemesters, courses: mock.mockCourses, components: mock.mockComponents,
  sessions: mock.mockSessions, adjustments: mock.mockAdjustments, todoGroups: mock.mockGroups,
  todos: mock.mockTodos, reminders: mock.mockReminders,
})) {
  const expected = data.map(item => {
    const keys = Object.keys(item)
    const values = Object.values(item).map(v => typeof v === 'boolean' ? Number(v) : v)
    db.prepare(`INSERT INTO ${table} (${keys}) VALUES (${keys.map(() => '?')})`).run(...values)
    return Object.fromEntries(keys.map((k, i) => [k, values[i]]))
  })
  assert.deepEqual(rows(table), expected)
}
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
const migration = readFileSync(new URL('../src-tauri/migrations/001_initial.sql', import.meta.url), 'utf8')
for (const enabled of [false, true]) {
  const connection = new DatabaseSync(':memory:', { enableForeignKeyConstraints: enabled })
  connection.exec('BEGIN')
  if (enabled) {
    connection.exec(migration)
    connection.exec('COMMIT')
    assert.equal(connection.prepare('SELECT count(*) AS n FROM periods').get().n, 12)
  } else {
    assert.throws(() => connection.exec(migration), /CHECK constraint failed/)
    connection.exec('ROLLBACK')
  }
  connection.close()
}
