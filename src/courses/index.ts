/* =========================================================
   All courses on the platform. To add a course:
   1. create src/courses/<id>/index.ts exporting a Course
   2. add it to COURSES below (status 'live' when ready)
   ========================================================= */
import type { Course } from '@/platform/types';
import { os } from './os';

const soon = (id: string, title: string, short: string, tagline: string, icon: string): Course =>
  ({ id, title, short, tagline, icon, status: 'soon', modules: [] });

export const COURSES: Course[] = [
  os,
  soon('networks', 'Computer Networks', 'Networks', 'Packets, routers and protocols, from a cable to the whole internet.', 'network'),
  soon('dsa', 'Data Structures & Algorithms', 'DSA', 'Arrays, trees, graphs and the algorithms that move through them.', 'graph'),
  soon('databases', 'Databases', 'Databases', 'Tables, indexes, transactions and how a query is actually run.', 'db'),
  soon('architecture', 'Computer Architecture', 'Architecture', 'Gates, pipelines and caches: what happens inside the chip.', 'chip')
];

export const courseById = (id: string) => COURSES.find(c => c.id === id);
