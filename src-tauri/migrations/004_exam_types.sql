ALTER TABLE exams ADD COLUMN type TEXT NOT NULL DEFAULT '期末考试' CHECK (trim(type) <> '');

CREATE TABLE exam_types (
  name TEXT PRIMARY KEY CHECK (trim(name) <> ''),
  builtin INTEGER NOT NULL DEFAULT 0 CHECK (builtin IN (0, 1))
) STRICT;

INSERT OR IGNORE INTO exam_types(name, builtin) VALUES ('半期考试', 1), ('期末考试', 1);
