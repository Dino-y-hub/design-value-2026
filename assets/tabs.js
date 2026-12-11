const DV_TABS = Array.from(document.querySelectorAll('.dv-tab'));
const DV_PANES = Array.from(document.querySelectorAll('.dv-pane'));
let dvCur = '';
function dvOpen(id, link) {
  if (!DV_PANES.some(p => p.id === id)) return false;
  dvCur = id;
  DV_PANES.forEach(p => { p.hidden = p.id !== id; });
  DV_TABS.forEach(t => { const on = t.dataset.tab === id; t.classList.toggle('on', on); t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
  if (link !== false) dash.setLink(id);
  dash._runAll();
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
}
window.addEventListener('beforeprint', () => { DV_PANES.forEach(p => { p.hidden = false; }); dash._runAll(); });
window.addEventListener('afterprint', () => dvOpen(dvCur, false));
