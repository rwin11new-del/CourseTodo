import type { CourseItem, Exam, SemesterOption } from './types';

export interface LoadedSemestersResult {
  semesters: SemesterOption[];
  source: 'empty';
}

export function loadPreviewSemesters(): LoadedSemestersResult {
  return { semesters: [], source: 'empty' };
}

export interface LoadedCoursesResult {
  courses: CourseItem[];
  source: 'empty';
}

export function loadPreviewCourses(): LoadedCoursesResult {
  return { courses: [], source: 'empty' };
}

export interface LoadedExamsResult {
  exams: Exam[];
  source: 'empty';
}

export function loadPreviewExams(): LoadedExamsResult {
  return { exams: [], source: 'empty' };
}
