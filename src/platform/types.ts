/* =========================================================
   Platform types. A Course has Modules, a Module has Lessons,
   a Lesson has a 3D scene and a list of Steps.
   Everything a new course needs is described here.
   ========================================================= */
import type { SceneBuilder, StepCtx } from '@/engine/director';

export type IconName = string;

/** Right-panel widgets (rendered as HTML next to the 3D scene). */
export type Widget =
  | { t: 'timeline'; items: string[]; head?: [string, string]; cap?: [string, string] }
  | { t: 'stat'; v: string; c: string }
  | { t: 'layers'; rows: [string, string[], boolean?][] }
  | { t: 'calls'; items: [string, string][] }
  | { t: 'mem'; parts: [string, number, string][]; cap?: [string, string, string?] }
  | { t: 'chips'; items: [string, string, string][]; title?: string }
  | { t: 'code'; code: string }
  | { t: 'list'; items: string[]; cycle?: boolean }
  | { t: 'compare'; a: [string, string]; b: [string, string]; hl?: 'a' | 'b' }
  | { t: 'states'; items: string[]; cycle?: boolean }
  | { t: 'table'; head: string[]; rows: string[][] }
  | { t: 'map' }
  | { t: 'tip'; text: string };

export interface Step<A = any> {
  /** short label used in the step pill */
  label: string;
  icon: IconName;
  title: string;
  /** paragraphs; **bold**, `code` and *italic* are supported */
  body: string[];
  widget?: Widget[];
  /** actor ids to frame with the camera ('all' = whole scene). Defaults to all. */
  focus?: string[] | 'all';
  /** dim actors that are not in focus */
  dim?: boolean;
  /** what happens in the 3D scene during this step */
  play?: (ctx: StepCtx, a: A) => void | Promise<void>;
}

export interface Lesson<A = any> {
  id: string;
  title: string;
  sub: string;
  min: number;
  /** learning goals; number = step (1-based) after which the goal is reached */
  learn?: [string, number][];
  /** builds the 3D scene once per lesson; returns named actors/handles used by steps */
  scene: (b: SceneBuilder) => A;
  steps: Step<A>[];
}

export interface Module {
  id: string;
  n: string;
  name: string;
  icon: IconName;
  lessons: Lesson[];
}

export interface QuizQuestion { q: string; o: string[]; a: number; w: string }
export interface GlossaryTerm { term: string; module: string; def: string; lesson?: string }

export interface Course {
  id: string;
  title: string;
  short: string;
  tagline: string;
  icon: IconName;
  status: 'live' | 'soon';
  accent?: string;
  modules: Module[];
  quiz?: Record<string, QuizQuestion[]>;
  glossary?: GlossaryTerm[];
  /** extra reference tables shown on the Reference page */
  reference?: { title: string; head: string[]; rows: string[][]; mono?: number[] }[];
  /** interactive tools shown in the Playground tab */
  tools?: { id: string; name: string; desc: string; render: (el: HTMLElement) => void }[];
}

/** Helper so lesson files get full type inference between scene() and play(). */
export function defineLesson<A>(l: Lesson<A>): Lesson<A> { return l; }

/** Indexed lesson (filled in by the registry). */
export interface LessonRef { lesson: Lesson; module: Module; course: Course; gi: number; mi: number; li: number }
