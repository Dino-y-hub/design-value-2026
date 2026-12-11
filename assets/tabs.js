const DV_TABS = Array.from(document.querySelectorAll('.dv-tab'));
const DV_PANES = Array.from(document.querySelectorAll('.dv-pane'));
const DV_NAV = document.querySelector('.dv-tabs');
const DV_INK = document.querySelector('.dv-tab-ink');
let dvCur = '';
function dvInk() {
  const t = DV_TABS.find(x => x.classList.contains('on'));
  if (!DV_INK || !t) return;
  DV_INK.style.width = t.offsetWidth + 'px';
  DV_INK.style.transform = 'translateX(' + t.offsetLeft + 'px)';
}
function dvOpen(id, link) {
  if (!DV_PANES.some(p => p.id === id)) return false;
  const from = DV_PANES.findIndex(p => p.id === dvCur), to = DV_PANES.findIndex(p => p.id === id);
  const same = id === dvCur;
  dvCur = id;
  if (!same) window.DV_EPOCH = (window.DV_EPOCH || 1) + 1;
  DV_PANES.forEach(p => {
    const on = p.id === id;
    if (on && !same) { p.classList.toggle('dv-in-r', from >= 0 && to > from); p.classList.toggle('dv-in-l', from >= 0 && to < from); }
    p.hidden = !on;
  });
  DV_TABS.forEach(t => { const on = t.dataset.tab === id; t.classList.toggle('on', on); t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
  dvInk();
  if (link !== false) dash.setLink(id);
  if (!same) {
    const pane = DV_PANES[to], names = new Set();
    pane.querySelectorAll('[data-draw]').forEach(e => names.add(e.dataset.draw));
    names.forEach(n => dash.draw(n));
  }
  return true;
}
window.DV_TAB = dvOpen;
DV_TABS.forEach((t, i) => {
  t.addEventListener('click', () => dvOpen(t.dataset.tab));
  t.addEventListener('keydown', e => {
    const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!k) return;
    e.preventDefault();
    const n = DV_TABS[(i + k + DV_TABS.length) % DV_TABS.length];
    n.focus(); dvOpen(n.dataset.tab);
  });
});
{
  let h = '';
  try { h = decodeURIComponent((location.hash || '').slice(1)); } catch (e) { h = ''; }
  const el = h ? document.getElementById(h) : null;
  const pane = el && el.closest ? el.closest('.dv-pane') : null;
  dvOpen(pane ? pane.id : (DV_PANES[0] ? DV_PANES[0].id : ''), false);
  requestAnimationFrame(() => { dvInk(); requestAnimationFrame(() => { if (DV_NAV) DV_NAV.classList.add('ready'); }); });
}
window.addEventListener('resize', dvInk);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(dvInk);
window.addEventListener('beforeprint', () => DV_PANES.forEach(p => { p.hidden = false; }));
window.addEventListener('afterprint', () => { const c = dvCur; dvCur = ''; dvOpen(c, false); });
