# Kernel Atlas

Interactive 3D lessons for students who are new to computer science. Each lesson is an isometric 3D scene that plays an animation for every step, with the explanation beside it. You can orbit the scene, zoom, pause it, change the speed, and hover any object to see what it is.

The first course is **Operating Systems**: 10 modules and 53 lessons, plus playground simulators, quizzes and a glossary. The platform is built so more courses (Networks, DSA, Databases, Architecture) can be added without touching the engine.

## Running it

```bash
npm install
npm run dev          # http://localhost:5173 with live reload
npm run build        # typecheck, then a production build in dist/
npm run preview      # serve dist/ at http://localhost:4173
npm run build:single # one self-contained HTML file in dist-single/
npm test             # simulator and content tests
```

Node 20 or newer is needed. `dist-single/index.html` opens straight from disk, which is handy for sharing or offline use. The normal `dist/` build has to be served over HTTP.

## Project layout

```
index.html                 app shell (top bar, player layout)
src/
  main.ts                  router: #/, #/<course>/<tutorials|playground|exercises|reference>/...
  core/                    dom helpers, icons, localStorage, brand
  engine/                  the 3D engine, shared by every course
    stage.ts               renderer, isometric camera, lights, shadows, orbit controls, picking
    director.ts            Actor, SceneBuilder, StepCtx (the lesson animation API)
    anim.ts                clock, tweens, pausable and cancellable runs
    models.ts              3D model library (CPU, RAM, disk, tokens, tables, platforms...)
    materials.ts           theme-aware palette, text rendered onto 3D planes
  platform/                Course / Module / Lesson types and the course registry
  sims/                    pure algorithm simulators (scheduling, paging, disk)
  ui/                      lesson player, widgets, search, tooltip, pages
  courses/
    index.ts               list of courses on the platform
    os/
      index.ts             the OS course manifest
      modules/             one file per module, each lesson with its own scene
      kits/                reusable OS scenes (whole computer, scheduler, memory, disk...)
      data/                quiz, glossary and cheat sheets
      tools.ts             playground tools
tests/                     vitest: simulators match textbook numbers, content is valid
legacy/                    v1 (plain HTML/JS), kept for reference
```

## How a lesson works

A lesson builds its scene once, then each step chooses what the camera looks at and plays a looping animation.

```ts
import { defineLesson } from '@/platform/types';
import * as M from '@/engine/models';
import { PAL } from '@/engine/materials';

export const myLesson = defineLesson({
  id: 'context-switch',                 // used in URLs, glossary and quiz links
  title: 'Context Switch',
  sub: 'How the CPU moves from one process to another.',
  min: 6,
  scene: b => {
    const cpu = b.add('cpu', M.cpuChip(), { at: [0, 0, 0], name: 'CPU', desc: 'Runs one process at a time.' });
    const p1 = b.add('p1', M.token('P1', PAL.p1), { at: [-4, 0, 2], name: 'Process 1', desc: 'Waiting for the CPU.' });
    return { cpu, p1 };                 // handles passed to every step
  },
  steps: [{
    label: 'Switch', icon: 'swap', title: 'Saving and loading state',
    body: ['The OS saves the **registers** of the old process and loads the new one.'],
    widget: [{ t: 'states', items: ['Save', 'Pick next', 'Load'], cycle: true }],
    focus: ['cpu', 'p1'],               // camera frames these, the rest dims
    async play(ctx, a) {
      await ctx.loop(async i => {
        ctx.beat(i);                    // highlights the matching widget row
        ctx.caption('<b>P1</b> moves onto the CPU');
        await ctx.send([a.p1, a.cpu], { color: PAL.p1 });
        await a.cpu.pulse();
      });
    }
  }]
});
```

Things to know:

- `b.add(id, model, { at, name, desc })` makes an **actor**. Name and desc appear when the student hovers it.
- `ctx.send(route, opts)` moves a packet along a smooth path between actors or points.
- `ctx.caption(html)` shows the one-line explanation under the scene.
- Every animation runs inside the step's run. Changing step, pausing or replaying stops it cleanly, so loops never leak.
- Use `PAL` colours only. The design uses solid colours, no gradients.

## Adding a lesson or module

1. Write the lesson in the module file under `src/courses/os/modules/`.
2. A new module goes in its own file, then gets listed in `src/courses/os/modules/index.ts`.
3. Add quiz questions to `src/courses/os/data/quiz.ts` and terms to `glossary.ts`.
4. Run `npm test`. The content test checks ids, icons, widgets, quiz answers and glossary links.

## Adding a new course

1. Create `src/courses/<id>/index.ts` that exports a `Course` (see `src/platform/types.ts`).
2. Reuse the engine and models. Put scenes specific to the course in `src/courses/<id>/kits/`.
3. Add it to `COURSES` in `src/courses/index.ts` with `status: 'live'`.

The catalog, sidebar, search, progress tracking, exercises and reference pages pick it up automatically.

## Branding

The name, tagline and "Created by" handle live in `src/core/brand.ts`.
