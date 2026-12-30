/* Module order for the OS course. Add new module files here. */
import type { Module } from '@/platform/types';
import { foundations } from './01-foundations';
import { processes } from './02-processes';
import { scheduling } from './03-scheduling';
import { concurrency } from './04-concurrency';
import { memory } from './05-memory';
import { io } from './06-io';
import { files } from './07-files';
import { security } from './08-security';
import { virtualization } from './09-virtualization';
import { together } from './10-together';

export const modules: Module[] = [
  foundations,
  processes,
  scheduling,
  concurrency,
  memory,
  io,
  files,
  security,
  virtualization,
  together
].filter(m => m.lessons.length > 0);
