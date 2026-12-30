/* One floating tooltip shared by the whole app. */
import { $, esc } from '@/core/dom';

const el = () => $('#tooltip');
function fill(title: string, sub?: string) {
  el().innerHTML = sub ? `${esc(title)}<div class="tt-sub">${esc(sub)}</div>` : esc(title);
  el().hidden = false;
}

export const tooltip = {
  /** above an element */
  over(target: Element, title: string, sub?: string) {
    fill(title, sub);
    const r = target.getBoundingClientRect();
    el().style.left = `${r.left + r.width / 2}px`;
    el().style.top = `${r.top - 9}px`;
  },
  /** at a pointer position */
  at(p: { x: number; y: number }, title: string, sub?: string) {
    fill(title, sub);
    el().style.left = `${p.x}px`;
    el().style.top = `${p.y - 16}px`;
  },
  hide() { el().hidden = true; }
};
