CREATE TABLE exams (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (trim(name) <> ''),
  date TEXT NOT NULL CHECK (date(date, '+0 days') IS date),
  startTime TEXT NOT NULL CHECK (startTime GLOB '[01][0-9]:[0-5][0-9]' OR startTime GLOB '2[0-3]:[0-5][0-9]'),
  location TEXT NOT NULL DEFAULT ''
) STRICT;

CREATE INDEX exams_by_time ON exams(date, startTime);
