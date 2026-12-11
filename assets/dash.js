// Minimal stand-in for the Claude dashboard runtime, so the report runs as a plain static page.
window.dash = (function () {
  const D = window.DV_DATA || {};
  const calcs = {}, cache = {}, draws = {};
  const visible = el => !el.closest('[hidden]');
  function data(id) {
    if (Object.prototype.hasOwnProperty.call(D, id)) return {status: 'ok', data: D[id]};
    const c = calcs[id];
    if (c) {
      if (!(id in cache)) cache[id] = c.fn(...c.inputs.map(i => data(i).data));
      return {status: 'ok', data: cache[id]};
    }
    return {status: 'missing', data: []};
  }
  function run(name) {
    const fn = draws[name]; if (!fn) return;
    document.querySelectorAll('[data-draw="' + name + '"]').forEach(el => { if (visible(el)) fn(el); });
  }
  function runAll() { Object.keys(draws).forEach(run); }
  let t = null;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(runAll, 120); });
  return {
    colors: ['#B5762A', '#7C93AE', '#5E8C6A', '#A35D6A'],
    data,
    calc(id, o) { calcs[id] = o; },
    loader() {},
    draw(name, fn) { if (typeof fn === 'function') draws[name] = fn; else run(name); },
    onData(fn) { fn(); },
    refresh() {},
    params() { return {}; }, setParams() {}, resetParams() {},
    setLink(id) { try { history.replaceState(null, '', '#' + id); } catch (e) {} },
    _runAll: runAll
  };
})();
