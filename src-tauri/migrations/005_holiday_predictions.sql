CREATE TABLE holiday_predictions (
  semesterId TEXT PRIMARY KEY REFERENCES semesters ON DELETE CASCADE,
  name TEXT,
  predictedStartDate TEXT CHECK (predictedStartDate IS NULL OR date(predictedStartDate, '+0 days') IS predictedStartDate),
  predictedEndDate TEXT CHECK (predictedEndDate IS NULL OR date(predictedEndDate, '+0 days') IS predictedEndDate),
  startTime TEXT CHECK (startTime GLOB '[01][0-9]:[0-5][0-9]' OR startTime GLOB '2[0-3]:[0-5][0-9]'),
  resolution TEXT CHECK (resolution IN ('exam-end', 'next-semester')),
  resolutionSignature TEXT,
  CHECK (predictedEndDate >= predictedStartDate)
) STRICT;

INSERT INTO holiday_predictions (semesterId, name, predictedStartDate, predictedEndDate, startTime)
SELECT semesterId, name, startDate, endDate, startTime FROM holiday_overrides;
