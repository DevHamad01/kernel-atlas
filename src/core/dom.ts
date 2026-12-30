/* Small DOM + text helpers shared by every UI module. */

export const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
export const $$ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll(sel)] as T[];

export const esc = (s: unknown) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** tiny markdown: **bold**, `code`, *italic*. Bold terms get a data-term hook for glossary tooltips. */
export const md = (s: string) => esc(s)
  .replace(/\*\*(.+?)\*\*/g, (_, t) => `<strong data-term="${t.toLowerCase()}">${t}</strong>`)
  .replace(/`(.+?)`/g, '<code>$1</code>')
  .replace(/\*(.+?)\*/g, '<em>$1</em>');

export function html(el: HTMLElement, markup: string) { el.innerHTML = markup; return el; }

export const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);
