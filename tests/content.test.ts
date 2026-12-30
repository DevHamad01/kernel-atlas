/* Content checks for every course: catches broken links, typos in widget types and missing icons before they ship. */
import { describe, it, expect } from 'vitest';
import { COURSES } from '@/courses';
import { indexCourse } from '@/platform/registry';
import { ICONS } from '@/core/icons';

const WIDGETS = new Set(['timeline', 'stat', 'layers', 'calls', 'mem', 'chips', 'code', 'list', 'compare', 'states', 'table', 'map', 'tip']);

for (const course of COURSES.filter(c => c.status === 'live')) {
  const idx = indexCourse(course);
  describe(`course: ${course.id}`, () => {
    it('has modules and lessons', () => {
      expect(course.modules.length).toBeGreaterThan(0);
      for (const m of course.modules) expect(m.lessons.length, m.id).toBeGreaterThan(0);
    });

    it('uses unique ids', () => {
      const mods = course.modules.map(m => m.id);
      expect(new Set(mods).size).toBe(mods.length);
      const lessons = idx.all.map(r => r.lesson.id);
      const dup = lessons.filter((id, i) => lessons.indexOf(id) !== i);
      expect(dup).toEqual([]);
    });

    for (const { lesson: l, module: m } of idx.all) {
      it(`${m.id}/${l.id} is well formed`, () => {
        expect(l.title.length).toBeGreaterThan(3);
        expect(l.sub.length).toBeGreaterThan(10);
        expect(l.min).toBeGreaterThan(0);
        expect(typeof l.scene).toBe('function');
        expect(l.steps.length).toBeGreaterThanOrEqual(2);
        for (const [i, s] of l.steps.entries()) {
          const where = `${l.id} step ${i + 1}`;
          expect(s.label, where).toBeTruthy();
          expect(s.label.length, `${where} label too long`).toBeLessThanOrEqual(22);
          expect(ICONS[s.icon], `${where} icon "${s.icon}"`).toBeTruthy();
          expect(s.title, where).toBeTruthy();
          expect(s.body.length, where).toBeGreaterThan(0);
          for (const p of s.body) expect((p.match(/\*\*/g) ?? []).length % 2, `${where} unbalanced **`).toBe(0);
          for (const w of s.widget ?? []) expect(WIDGETS.has(w.t), `${where} widget ${w.t}`).toBe(true);
          if (s.focus && s.focus !== 'all') expect(s.focus.length, where).toBeGreaterThan(0);
        }
        for (const [goal, at] of l.learn ?? []) {
          expect(goal).toBeTruthy();
          expect(at, `${l.id} learn "${goal}"`).toBeLessThanOrEqual(l.steps.length);
        }
      });
    }

    it('module icons exist', () => {
      for (const m of course.modules) expect(ICONS[m.icon], m.id).toBeTruthy();
    });

    it('quiz questions are valid', () => {
      for (const m of course.modules) {
        const qs = course.quiz?.[m.id] ?? [];
        expect(qs.length, `quiz for ${m.id}`).toBeGreaterThan(0);
        for (const q of qs) {
          expect(q.o.length).toBeGreaterThanOrEqual(2);
          expect(q.a).toBeGreaterThanOrEqual(0);
          expect(q.a).toBeLessThan(q.o.length);
          expect(q.w.length).toBeGreaterThan(5);
        }
      }
    });

    it('glossary terms point at real modules and lessons', () => {
      for (const g of course.glossary ?? []) {
        expect(idx.module(g.module), `${g.term} module ${g.module}`).toBeTruthy();
        if (g.lesson) expect(idx.byId.has(g.lesson), `${g.term} lesson ${g.lesson}`).toBe(true);
      }
    });
  });
}
