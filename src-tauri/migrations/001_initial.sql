-- Enable foreign_keys on every connection before starting a transaction.
PRAGMA foreign_keys = ON;

-- Inside a migration transaction the PRAGMA above cannot change the setting.
-- Abort if the driver did not enable enforcement before BEGIN.
CREATE TEMP TABLE check_fk (enabled INTEGER NOT NULL CHECK (enabled = 1));
INSERT INTO check_fk VALUES ((SELECT * FROM pragma_foreign_keys));
DROP TABLE temp.check_fk;

CREATE TABLE periods (
  number INTEGER PRIMARY KEY CHECK (number BETWEEN 1 AND 12),
  startTime TEXT NOT NULL CHECK (startTime GLOB '[01][0-9]:[0-5][0-9]' OR startTime GLOB '2[0-3]:[0-5][0-9]'),
  endTime TEXT NOT NULL CHECK (endTime GLOB '[01][0-9]:[0-5][0-9]' OR endTime GLOB '2[0-3]:[0-5][0-9]'),
  CHECK (startTime < endTime)
) STRICT;

INSERT INTO periods VALUES
  (1, '08:00', '08:45'),
  (2, '08:50', '09:35'),
  (3, '10:05', '10:50'),
  (4, '10:55', '11:40'),
  (5, '13:30', '14:15'),
  (6, '14:20', '15:05'),
  (7, '15:35', '16:20'),
  (8, '16:25', '17:10'),
  (9, '18:30', '19:15'),
  (10, '19:20', '20:05'),
  (11, '20:10', '20:55'),
  (12, '21:00', '21:45');

CREATE TABLE semesters (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (trim(name) <> ''),
  firstMonday TEXT NOT NULL CHECK (date(firstMonday, '+0 days') IS firstMonday AND strftime('%w', firstMonday) = '1'),
  weeks INTEGER NOT NULL CHECK (weeks > 0)
) STRICT;

CREATE TABLE courses (
  id TEXT PRIMARY KEY,
  semesterId TEXT NOT NULL REFERENCES semesters ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (trim(name) <> ''),
  credits REAL CHECK (credits >= 0)
) STRICT;
CREATE INDEX courses_by_semester ON courses(semesterId);

-- Unscheduled components need no sessions.
CREATE TABLE components (
  id TEXT PRIMARY KEY,
  courseId TEXT NOT NULL REFERENCES courses ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('theory','lab','computer','practice','online','other')),
  teacher TEXT,
  weeksText TEXT NOT NULL,
  hours REAL CHECK (hours >= 0),
  platform TEXT
) STRICT;
CREATE INDEX components_by_course ON components(courseId);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  componentId TEXT NOT NULL REFERENCES components ON DELETE CASCADE,
  date TEXT NOT NULL CHECK (date(date, '+0 days') IS date),
  firstPeriod INTEGER NOT NULL REFERENCES periods,
  lastPeriod INTEGER NOT NULL REFERENCES periods CHECK (lastPeriod >= firstPeriod),
  location TEXT,
  origin TEXT NOT NULL CHECK (origin IN ('regular','makeup')),
  originalId TEXT,
  CHECK (originalId IS NULL OR (origin = 'makeup' AND originalId <> id)),
  UNIQUE (id, componentId),
  FOREIGN KEY (originalId, componentId) REFERENCES sessions(id, componentId) ON DELETE CASCADE
) STRICT;
CREATE INDEX sessions_by_date ON sessions(date);
CREATE INDEX sessions_by_component ON sessions(componentId);

CREATE TABLE adjustments (
  sessionId TEXT PRIMARY KEY REFERENCES sessions ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('move','cancel')),
  date TEXT CHECK (date(date, '+0 days') IS date),
  firstPeriod INTEGER REFERENCES periods,
  lastPeriod INTEGER REFERENCES periods CHECK (lastPeriod >= firstPeriod),
  location TEXT,
  CHECK ((action = 'move' AND date IS NOT NULL AND firstPeriod IS NOT NULL AND lastPeriod IS NOT NULL)
      OR (action = 'cancel' AND date IS NULL AND firstPeriod IS NULL AND lastPeriod IS NULL AND location IS NULL))
) STRICT;

CREATE VIEW effectiveSessions AS
SELECT s.id, s.componentId, coalesce(a.date,s.date) AS date,
       coalesce(a.firstPeriod,s.firstPeriod) AS firstPeriod,
       coalesce(a.lastPeriod,s.lastPeriod) AS lastPeriod,
       CASE WHEN a.action = 'move' THEN a.location ELSE s.location END AS location,
       s.origin, s.originalId
FROM sessions s LEFT JOIN adjustments a ON s.id = a.sessionId
WHERE a.action IS NOT 'cancel';

CREATE TABLE todoGroups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (trim(name) <> '')
) STRICT;

-- Both times NULL means all day. Overlaps are allowed after user confirmation.
CREATE TABLE todos (
  id TEXT PRIMARY KEY,
  groupId TEXT REFERENCES todoGroups ON DELETE SET NULL,
  name TEXT NOT NULL CHECK (trim(name) <> ''),
  date TEXT NOT NULL CHECK (date(date, '+0 days') IS date),
  startTime TEXT CHECK (startTime GLOB '[01][0-9]:[0-5][0-9]' OR startTime GLOB '2[0-3]:[0-5][0-9]'),
  endTime TEXT CHECK (endTime GLOB '[01][0-9]:[0-5][0-9]' OR endTime GLOB '2[0-3]:[0-5][0-9]'),
  completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0,1)),
  CHECK ((startTime IS NULL) = (endTime IS NULL) AND (startTime IS NULL OR startTime < endTime))
) STRICT;
CREATE INDEX todos_by_date ON todos(date);

CREATE TABLE reminders (
  id TEXT PRIMARY KEY,
  sessionId TEXT REFERENCES sessions ON DELETE CASCADE,
  todoId TEXT REFERENCES todos ON DELETE CASCADE,
  minutesBefore INTEGER NOT NULL CHECK (minutesBefore >= 0),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  CHECK ((sessionId IS NULL) <> (todoId IS NULL))
) STRICT;
