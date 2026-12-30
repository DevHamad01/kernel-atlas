/* =========================================================
   Course manifest: Operating Systems.
   Modules live in ./modules, shared 3D scene kits in ./kits,
   quiz / glossary / cheat sheets in ./data.
   ========================================================= */
import type { Course } from '@/platform/types';
import { modules } from './modules';
import { quiz } from './data/quiz';
import { glossary } from './data/glossary';
import { reference } from './data/reference';
import { cpuTool, pageTool, diskTool } from './tools';

export const os: Course = {
  id: 'os',
  title: 'Operating Systems',
  short: 'Operating Systems',
  tagline: 'How one machine runs many programs: processes, scheduling, memory, files and protection, shown in 3D.',
  icon: 'cpu',
  status: 'live',
  modules,
  quiz,
  glossary,
  reference,
  tools: [
    { id: 'cpu', name: 'CPU Scheduler', desc: 'FCFS, SJF, SRTF, Priority and Round Robin with a Gantt chart', render: cpuTool },
    { id: 'memory', name: 'Page Replacement', desc: 'FIFO, LRU, Optimal and Clock, frame by frame', render: pageTool },
    { id: 'disk', name: 'Disk Scheduling', desc: 'FCFS, SSTF, SCAN, C-SCAN, LOOK and C-LOOK', render: diskTool }
  ]
};
