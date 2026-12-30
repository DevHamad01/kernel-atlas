/* =========================================================
   App entry: routing between the catalog, lesson player and
   course pages.

   Routes
     #/                                  course catalog
     #/<course>/tutorials[/<lesson>[/<step>]]
     #/<course>/playground[/<tool>]
     #/<course>/exercises[/<module>]
     #/<course>/reference
   ========================================================= */
import './styles/app.css';
import { COURSES, courseById } from './courses';
import { indexCourse } from './platform/registry';
import { $, $$ } from './core/dom';
import { ico } from './core/icons';
import { store, progress } from './core/store';
import { BRAND } from './core/brand';
import { player } from './ui/player';
import { tooltip } from './ui/tooltip';
import { initSearch, search } from './ui/search';
import { renderHome } from './ui/pages/home';
import { renderPlayground } from './ui/pages/playground';
import { renderExercises } from './ui/pages/exercises';
import { renderReference } from './ui/pages/reference';

const VIEWS = ['home', 'tutorials', 'playground', 'exercises', 'reference'] as const;
type View = typeof VIEWS[number];
const TABS: [View, string, string][] = [['tutorials', 'Tutorials', 'book'], ['playground', 'Playground', 'play'], ['exercises', 'Exercises', 'braces'], ['reference', 'Reference', 'target']];

/* brand */
$('#brandName').textContent = BRAND.name;
$('#creatorHandle').textContent = BRAND.handle;
($('#creatorLink') as HTMLAnchorElement).href = BRAND.link;

function setTabs(courseId: string | null, view: View) {
  const c = courseId ? courseById(courseId) : null;
  $('#brandTag').textContent = c ? c.title : BRAND.tagline;
  $('#tabs').innerHTML = c
    ? TABS.map(([v, label, icon]) => `<a href="#/${c.id}/${v}" data-tab="${v}" class="${v === view ? 'on' : ''}">${ico(icon, '')}${label}</a>`).join('')
    : `<a href="#/" class="on">${ico('grid', '')}Courses</a>`;
}

function show(view: View) {
  VIEWS.forEach(v => { $('#view-' + v).hidden = v !== view; });
  document.body.dataset.view = view;
}

function route() {
  tooltip.hide();
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  // legacy v1 links: #/tutorials/<lesson>
  if (parts[0] && (VIEWS as readonly string[]).includes(parts[0])) { location.replace(`#/os/${parts.join('/')}`); return; }

  const course = parts[0] ? courseById(parts[0]) : undefined;
  if (!course || course.status !== 'live') {
    player.hide(); show('home'); setTabs(null, 'home');
    document.title = `${BRAND.name} · ${BRAND.tagline}`;
    renderHome($('#view-home'), COURSES);
    return;
  }
  const view = ((VIEWS as readonly string[]).includes(parts[1]) ? parts[1] : 'tutorials') as View;
  setTabs(course.id, view);
  show(view);
  if (view === 'tutorials') {
    const idx = indexCourse(course);
    const ref = idx.byId.get(parts[2]) ?? idx.byId.get(progress.last(course.id) ?? '') ?? idx.all[0];
    player.show(ref, (parseInt(parts[3]) || 1) - 1);
    return;
  }
  player.hide();
  const el = $('#view-' + view);
  document.title = `${view[0].toUpperCase() + view.slice(1)} · ${course.short} · ${BRAND.name}`;
  if (view === 'playground') renderPlayground(el, course, parts[2]);
  if (view === 'exercises') renderExercises(el, course, parts[2]);
  if (view === 'reference') renderReference(el, course);
  el.scrollTop = 0;
}

/* theme */
function setTheme(dark: boolean) {
  if (dark) document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
  store.set('theme', dark ? 'dark' : 'light');
}
$('#themeBtn').onclick = () => {
  setTheme(document.documentElement.dataset.theme !== 'dark');
  if (document.body.dataset.view === 'tutorials') player.refresh(); // rebuild scene with the new palette
};

/* language menu (placeholder for future translations) */
$('#langBtn').onclick = e => { e.stopPropagation(); $('#langMenu').hidden = !$('#langMenu').hidden; };
document.addEventListener('click', () => { $('#langMenu').hidden = true; });

/* keyboard */
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); search.isOpen ? search.close() : search.open(); return; }
  if (e.key === 'Escape') { search.close(); $('#langMenu').hidden = true; tooltip.hide(); return; }
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName ?? '') || search.isOpen) return;
  if (document.body.dataset.view !== 'tutorials') return;
  if (e.key === 'ArrowRight') player.next();
  if (e.key === 'ArrowLeft') player.prev();
  if (e.key === ' ') { e.preventDefault(); player.togglePause(); }
});

initSearch(COURSES);
window.addEventListener('hashchange', route);
route();

// keep tooltips from sticking when the pointer leaves the window
window.addEventListener('blur', () => tooltip.hide());
$$('.views').forEach(v => v.addEventListener('scroll', () => tooltip.hide(), true));
