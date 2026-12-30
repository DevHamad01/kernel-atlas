/* =========================================================
   Course registry: indexes every course so the UI can look up
   lessons by id and walk them in order.
   ========================================================= */
import type { Course, Lesson, LessonRef, Module } from './types';

export interface CourseIndex {
  course: Course;
  all: LessonRef[];
  byId: Map<string, LessonRef>;
  module: (id: string) => Module | undefined;
}

const cache = new Map<string, CourseIndex>();

export function indexCourse(course: Course): CourseIndex {
  const hit = cache.get(course.id);
  if (hit) return hit;
  const all: LessonRef[] = [];
  course.modules.forEach((module, mi) => module.lessons.forEach((lesson: Lesson, li) => {
    all.push({ lesson, module, course, gi: all.length, mi, li });
  }));
  const byId = new Map(all.map(r => [r.lesson.id, r]));
  const idx: CourseIndex = { course, all, byId, module: id => course.modules.find(m => m.id === id) };
  cache.set(course.id, idx);
  return idx;
}
