CREATE TABLE holiday_overrides (
  semesterId TEXT PRIMARY KEY REFERENCES semesters ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (trim(name) <> ''),
  startDate TEXT NOT NULL CHECK (date(startDate, '+0 days') IS startDate),
  endDate TEXT NOT NULL CHECK (date(endDate, '+0 days') IS endDate AND endDate >= startDate),
  startTime TEXT CHECK (startTime GLOB '[01][0-9]:[0-5][0-9]' OR startTime GLOB '2[0-3]:[0-5][0-9]')
) STRICT;

CREATE TABLE anniversaries (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (trim(name) <> ''),
  date TEXT NOT NULL CHECK (
    date(date, '+0 days') IS date OR
    (length(date) = 5 AND date('2000-' || date, '+0 days') IS ('2000-' || date))
  ),
  repeatYearly INTEGER NOT NULL DEFAULT 1 CHECK (repeatYearly IN (0, 1))
) STRICT;

CREATE TABLE adjust_days (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL CHECK (date(date, '+0 days') IS date),
  type TEXT NOT NULL CHECK (type IN ('rest', 'makeup')),
  name TEXT NOT NULL DEFAULT '',
  sourceWeekday INTEGER CHECK (sourceWeekday IS NULL OR sourceWeekday BETWEEN 1 AND 7)
) STRICT;

CREATE INDEX adjust_days_by_date ON adjust_days(date);
