const S = window.DV_S;
const ZH = window.DV_LANG === 'zh-TW';
const root = document.querySelector('.dv');
if (root) { root.style.setProperty('--dv-hero', dash.colors[0]); root.style.setProperty('--dv-mk', dash.colors[1] || dash.colors[0]); }
const ntd = v => 'NT$' + d3.format(',')(Math.round(v));
const short = v => {
  if (ZH) { return v >= 1e4 ? 'NT$' + d3.format(',.0f')(v / 1e4) + '萬' : ntd(v); }
  return v >= 1e6 ? 'NT$' + d3.format('.2f')(v / 1e6) + 'M' : v >= 1e3 ? 'NT$' + d3.format('.0f')(v / 1e3) + 'K' : ntd(v);
};
const SECTION = S.SEC;
const BASIS = S.BASIS;
const MONTHS = ZH ? d3.range(1, 13).map(m => m + '月') : ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

const RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
window.DV_EPOCH = window.DV_EPOCH || 1;
// true the first time an element is drawn after a tab opens (and for a moment after, in case it is redrawn at once)
function fresh(el) {
  if (RM) return false;
  const now = performance.now();
  if (el.__dvEpoch !== window.DV_EPOCH) { el.__dvEpoch = window.DV_EPOCH; el.__dvT = now; return true; }
  return now - el.__dvT < 250;
}
function tween(el, to, fmt, from, dur) {
  cancelAnimationFrame(el.__dvRaf);
  if (RM || from == null || from === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now(), d = dur || 900;
  const step = now => {
    const k = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(k === 1 ? to : from + (to - from) * e);
    if (k < 1) el.__dvRaf = requestAnimationFrame(step);
  };
  el.textContent = fmt(from); el.__dvRaf = requestAnimationFrame(step);
}
function anim(sel, A, from, to, i) {
  Object.keys(to).forEach(k => sel.attr(k, A ? from[k] : to[k]));
  if (A) { let t = sel.transition().delay((i || 0) * 45).duration(750).ease(d3.easeCubicOut); Object.keys(to).forEach(k => { t = t.attr(k, to[k]); }); }
  return sel;
}
function widthFrom(fill, from, to) {
  fill.style.width = (RM ? to : from) + '%';
  if (!RM && from !== to) requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = to + '%'; }));
}
function one(id) { const r = dash.data(id); return r.status === 'ok' && r.data && r.data.length ? r.data[0] : null; }
function txt(name, get, fmt) {
  dash.draw(name, el => {
    const s = one('summary'); if (!s) { el.textContent = '—'; return; }
    const v = get(s); tween(el, v, fmt, fresh(el) ? 0 : v);
  });
}
const n0 = x => d3.format(',')(Math.round(x));
txt('t_n', s => s.priced_n, n0); txt('t_brands', s => s.brands, n0); txt('t_total', s => s.total, short);
txt('t_agency', s => s.agency_total, short); txt('t_prod', s => s.agency_prod, short);
txt('k_total', s => s.total, short); txt('k_floor', s => s.floor, short); txt('k_n', s => s.priced_n, n0);
txt('k_proj', s => s.projects, n0); txt('t_month', s => s.per_month, short); txt('k_rev', s => s.rev_n, n0); txt('k_mult', s => s.multiple, x => d3.format('.1f')(x));

function tipper(el) {
  el.style.position = 'relative';
  const tip = document.createElement('div'); tip.className = 'dv-tip'; el.appendChild(tip);
  return {
    show(ev, lines) {
      tip.replaceChildren(...lines.map((l, i) => { const d = document.createElement('div'); d.textContent = l; if (i === 0) d.style.fontWeight = '500'; return d; }));
      tip.style.display = 'block';
      const r = el.getBoundingClientRect(); let x = ev.clientX - r.left + 12, y = ev.clientY - r.top + 12;
      if (x + tip.offsetWidth > el.clientWidth) x = Math.max(0, ev.clientX - r.left - tip.offsetWidth - 12);
      tip.style.left = x + 'px'; tip.style.top = y + 'px';
    },
    hide() { tip.style.display = 'none'; }
  };
}
function svgIn(el, w, h, label) {
  el.replaceChildren();
  return d3.select(el).append('svg').attr('width', w).attr('height', h).attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('aria-label', label);
}
function measure(svg, texts) {
  const t = svg.append('text').style('font-size', '12px'); let m = 0;
  texts.forEach(s => { t.text(s); m = Math.max(m, t.node().getComputedTextLength()); }); t.remove(); return m;
}

function drawCmp(name, group) {
  dash.draw(name, el => {
    const r = dash.data('compare');
    if (r.status !== 'ok') { el.textContent = r.status === 'error' ? S.FAILED : '—'; return; }
    const g = r.data.find(d => d.group === group); if (!g) { el.textContent = '—'; return; }
    const w = el.clientWidth || 300, rows = [
      {k: S.AGENCY, v: g.agency_prod, n: g.agency_pieces, c: 'var(--cds-chart-muted)'},
      {k: S.DINO, v: g.dino_value, n: g.dino_n, c: dash.colors[0]}];
    const svg = svgIn(el, w, 150, S.AGENCY + ' ' + ntd(g.agency_prod) + ' / ' + S.DINO + ' ' + ntd(g.dino_value));
    const tip = tipper(el);
    const valW = measure(svg, rows.map(d => short(d.v))) + 8;
    const x = d3.scaleLinear([0, d3.max(rows, d => d.v)], [0, Math.max(40, w - valW)]);
    const A = fresh(el);
    rows.forEach((d, i) => {
      const y = i * 62;
      svg.append('text').attr('class', 'lbl').attr('x', 0).attr('y', y + 13).text(d.k + ' · ' + d.n + ' ' + S.PIECES);
      anim(svg.append('rect').attr('x', 0).attr('y', y + 21).attr('height', 24).attr('rx', 3).style('fill', d.c)
        .on('pointermove', ev => tip.show(ev, [d.k, ntd(d.v), d.n + ' ' + S.PIECES, S.PER_PIECE + ' ' + ntd(d.v / d.n)])).on('pointerleave', tip.hide),
        A, {width: 2}, {width: Math.max(2, x(d.v))}, i * 4);
      svg.append('text').attr('class', 'val').attr('x', x(d.v) + 6).attr('y', y + 38).text(short(d.v));
    });
    svg.append('text').attr('x', 0).attr('y', 144).text(S.FOOT[0] + ntd(g.agency_prod / g.agency_pieces) + S.FOOT[1] + ntd(g.dino_value / g.dino_n) + S.FOOT[2]);
  });
}
drawCmp('cmp_kkb', 'Kakubin'); drawCmp('cmp_hos', 'HOS');

dash.draw('ret', el => {
  const r = dash.data('retainer_sections');
  if (r.status !== 'ok') { el.textContent = r.status === 'error' ? S.FAILED : '—'; return; }
  const rows = r.data.filter(d => d.amount > 0), w = el.clientWidth || 600;
  const total = d3.sum(rows, d => d.amount);
  const svg = svgIn(el, w, 190, S.RET_H); const tip = tipper(el);
  const x = d3.scaleLinear([0, total], [0, w]); let acc = 0;
  const col = d => d.compared ? dash.colors[0] : 'var(--cds-chart-muted)';
  const A = fresh(el);
  rows.forEach((d, i) => {
    const x0 = x(acc); acc += d.amount;
    anim(svg.append('rect').attr('y', 6).attr('height', 44).attr('rx', 3), A, {x: x0, width: 0}, {x: x0, width: Math.max(1, x(d.amount) - 2)}, i * 3)
      .style('fill', col(d)).style('opacity', d.compared ? 1 : 0.45 + i * 0.12)
      .on('pointermove', ev => tip.show(ev, [SECTION[d.section], ntd(d.amount), d3.format('.0%')(d.amount / total) + ' ' + S.OF_RET, d.compared ? S.COMPARED : S.EXCLUDED])).on('pointerleave', tip.hide);
  });
  const g = svg.append('g').attr('transform', 'translate(0,72)');
  const colW = Math.max(150, w / 2);
  rows.forEach((d, i) => {
    const cx = (i % 2) * colW, cy = Math.floor(i / 2) * 36;
    g.append('rect').attr('x', cx).attr('y', cy).attr('width', 10).attr('height', 10).attr('rx', 2).style('fill', col(d)).style('opacity', d.compared ? 1 : 0.45 + i * 0.12);
    g.append('text').attr('class', 'lbl').attr('x', cx + 16).attr('y', cy + 9).text(SECTION[d.section] + (d.compared ? '  ✓ ' + S.COMPARED_SHORT : ''));
    g.append('text').attr('x', cx + 16).attr('y', cy + 25).text(ntd(d.amount) + ' · ' + d3.format('.0%')(d.amount / total));
  });
});

dash.draw('months', el => {
  const r = dash.data('bymonth');
  if (r.status !== 'ok') { el.textContent = r.status === 'error' ? S.FAILED : '—'; return; }
  const rows = r.data, w = el.clientWidth || 400, h = 240, m = {t: 10, r: 4, b: 22, l: 0};
  const svg = svgIn(el, w, h, S.MONTHS_H); const tip = tipper(el);
  const ymax = d3.max(rows, d => d.total);
  const y = d3.scaleLinear([0, ymax], [h - m.b, m.t]).nice();
  m.l = measure(svg, y.ticks(4).map(short)) + 8;
  const x = d3.scaleBand(rows.map(d => d.month), [m.l, w - m.r]).padding(0.22);
  svg.append('g').selectAll('line').data(y.ticks(4)).join('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y).attr('y2', y).style('stroke', 'var(--cds-chart-grid)');
  svg.append('g').selectAll('text').data(y.ticks(4)).join('text').attr('x', m.l - 6).attr('y', d => y(d) + 4).attr('text-anchor', 'end').text(short);
  const every = x.bandwidth() < 22 ? 2 : 1;
  svg.append('g').selectAll('text').data(rows).join('text').attr('x', d => x(d.month) + x.bandwidth() / 2).attr('y', h - 6).attr('text-anchor', 'middle').text((d, i) => i % every ? '' : MONTHS[d.month - 1]);
  const A = fresh(el);
  rows.forEach((d, i) => {
    const g = svg.append('g');
    anim(g.append('rect').attr('x', x(d.month)).attr('width', x.bandwidth()).style('fill', dash.colors[0]), A, {y: y(0), height: 0}, {y: y(d.rate_card), height: y(0) - y(d.rate_card)}, i);
    anim(g.append('rect').attr('x', x(d.month)).attr('width', x.bandwidth()).style('fill', dash.colors[1] || dash.colors[0]), A, {y: y(0), height: 0}, {y: y(d.total), height: y(d.rate_card) - y(d.total)}, i + 4);
    g.on('pointermove', ev => tip.show(ev, [MONTHS[d.month - 1], S.TOTAL + ' ' + ntd(d.total), S.RC + ' ' + ntd(d.rate_card), S.MK + ' ' + ntd(d.market)])).on('pointerleave', tip.hide);
  });
});

dash.draw('brands', el => {
  const r = dash.data('bybrand');
  if (r.status !== 'ok') { el.textContent = r.status === 'error' ? S.FAILED : '—'; return; }
  const rows = r.data, w = el.clientWidth || 400, bh = 18, gap = 7, h = rows.length * (bh + gap);
  el.style.minHeight = h + 'px';
  const svg = svgIn(el, w, h, S.BRANDS_H); const tip = tipper(el);
  const name = b => b === '其他' ? S.OTHER : b;
  const labW = measure(svg, rows.map(d => name(d.brand))) + 10, valW = measure(svg, rows.map(d => short(d.value))) + 8;
  const x = d3.scaleLinear([0, d3.max(rows, d => d.value)], [0, Math.max(30, w - labW - valW)]);
  const A = fresh(el);
  rows.forEach((d, i) => {
    const y = i * (bh + gap);
    svg.append('text').attr('class', 'lbl').attr('x', labW - 8).attr('y', y + 13).attr('text-anchor', 'end').text(name(d.brand));
    anim(svg.append('rect').attr('x', labW).attr('y', y).attr('height', bh).attr('rx', 3).style('fill', dash.colors[0])
      .on('pointermove', ev => tip.show(ev, [name(d.brand), ntd(d.value), d.n + ' ' + S.PIECES])).on('pointerleave', tip.hide),
      A, {width: 2}, {width: Math.max(2, x(d.value))}, i);
    svg.append('text').attr('class', 'val').attr('x', labW + x(d.value) + 6).attr('y', y + 13).text(short(d.value));
  });
});

dash.draw('method', tb => {
  const r = dash.data('bycat'); tb.replaceChildren();
  if (r.status !== 'ok') return;
  r.data.forEach(d => {
    const tr = document.createElement('tr'); tr.dataset.key = d.cat;
    const cells = [d.label, BASIS[d.basis], d.unit ? ntd(d.unit) : '—', d3.format(',')(d.n), ntd(d.value), ntd(d.floor), d.note];
    cells.forEach((c, i) => { const td = document.createElement('td'); if (i >= 2 && i <= 5) td.className = 'n';
      if (i === 1) { const s = document.createElement('span'); s.className = 'dv-pill'; s.textContent = c; td.appendChild(s); } else td.textContent = c;
      tr.appendChild(td); });
    tb.appendChild(tr);
  });
});

window.DV_BRAND = window.DV_BRAND || '';
dash.draw('brandsel', sel => {
  const r = dash.data('bybrand');
  sel.replaceChildren(new Option(S.ALL, ''), ...(r.status === 'ok' ? r.data : []).map(d => new Option(d.brand === '其他' ? S.OTHER : d.brand, d.brand)));
  sel.value = window.DV_BRAND;
  sel.onchange = () => { window.DV_BRAND = sel.value; dash.draw('log'); dash.draw('log_count'); };
});
const catLabel = {};
function logRows() {
  const r = dash.data('deliverables'), rates = dash.data('rates');
  if (r.status !== 'ok') return null;
  if (rates.status === 'ok') rates.data.forEach(c => catLabel[c.cat] = ZH ? c.zh : c.en);
  return r.data.filter(d => d.leaf && (!window.DV_BRAND || d.brand === window.DV_BRAND) && (!window.DV_ROLE || (ROLE_CATS[window.DV_ROLE] || []).includes(d.cat))).sort((a, b) => b.value - a.value || a.month - b.month);
}
dash.draw('log_count', el => {
  const rows = logRows(); el.replaceChildren();
  if (!rows) { el.textContent = '—'; return; }
  el.append(rows.length + ' ' + S.ROWS + ' · ' + ntd(d3.sum(rows, d => d.value)));
  if (window.DV_ROLE && ROLE[window.DV_ROLE]) {
    el.append((ZH ? ' · 角色：' : ' · Role: ') + ROLE[window.DV_ROLE][0]);
    const b = document.createElement('button'); b.className = 'dv-clear'; b.textContent = ZH ? '清除篩選 ×' : 'Clear ×';
    b.onclick = () => { window.DV_ROLE = ''; dash.draw('roles'); dash.draw('log'); dash.draw('log_count'); };
    el.appendChild(b);
  }
});
dash.draw('log', tb => {
  const rows = logRows(); tb.replaceChildren(); if (!rows) return;
  rows.forEach(d => {
    const tr = document.createElement('tr'); tr.dataset.key = d.wbs;
    [d.wbs, d.name, d.brand === '其他' ? S.OTHER : d.brand, MONTHS[d.month - 1], catLabel[d.cat] || d.cat, d.qty, d.value ? ntd(d.value) : '—'].forEach((c, i) => {
      const td = document.createElement('td'); td.textContent = c; if (i >= 5) td.className = 'n'; if (!d.value) td.style.color = 'var(--color-fg-muted)'; tr.appendChild(td); });
    tb.appendChild(tr);
  });
});

const ROLE = ZH ? {
  photo: ['攝影師', '活動、快閃店、店家與產品拍攝', '外包行情：商業攝影全天 NT$24,000–50,000'],
  video: ['影片製作／剪輯師', '原創影片、活動回顧、字幕警語與尺寸版本', '外包行情：短影音 NT$6,000–50,000／支'],
  pack: ['包裝／標籤設計師', '中標、包裝、產製批號與公司名更新、周邊', '外包行情：包裝設計 NT$3,000–30,000／件'],
  digital: ['數位／社群設計師', '廣告素材、社群圖、延伸尺寸與中文化', '外包行情：Banner NT$500–3,000／張'],
  graphic: ['平面／通路設計師', 'KV、POSM、菜單、店裝大圖、EDM、印刷廣告', '外包行情：海報 NT$2,500–12,000／件'],
  support: ['美編／製作支援', '去背、修圖、合成、檔案整理', '外包行情：商品圖美編 NT$500–2,000／張']
} : {
  photo: ['Photographer', 'Events, pop-ups, venues and product shots', 'Market rate: commercial photography NT$24,000–50,000 / day'],
  video: ['Video producer & editor', 'Original films, event recaps, subtitles, warnings and size versions', 'Market rate: short video NT$6,000–50,000 / video'],
  pack: ['Packaging & label designer', 'Back labels, packs, batch-number and company-name updates, merch', 'Market rate: packaging design NT$3,000–30,000 / piece'],
  digital: ['Digital & social designer', 'Ad creatives, social graphics, resizes and localisation', 'Market rate: banners NT$500–3,000 / size'],
  graphic: ['Graphic & retail designer', 'KVs, POSM, menus, store décor, EDMs, print ads', 'Market rate: posters NT$2,500–12,000 / piece'],
  support: ['Production artist', 'Cut-outs, retouching, compositing, file prep', 'Market rate: product retouching NT$500–2,000 / image']
};
dash.draw('roles', el => {
  const r = dash.data('byrole'); el.replaceChildren();
  if (r.status !== 'ok') { el.textContent = r.status === 'error' ? S.FAILED : '—'; return; }
  const sc = window.DV_SC || 'value';
  const val = d => sc === 'floor' ? d.floor : sc === 'upper' ? d.upper : d.value;
  const max = d3.max(r.data, val);
  const A = fresh(el), prev = window.DV_ROLE_PREV || {};
  window.DV_ROLE_PREV = {};
  r.data.forEach((d, i) => {
    const t = ROLE[d.role] || [d.role, '', ''];
    const card = document.createElement('div'); card.className = 'dv-card dv-role'; card.id = 'role-' + d.role;
    const k = document.createElement('p'); k.className = 'dv-role-n'; k.textContent = String(i + 1).padStart(2, '0');
    const h = document.createElement('h3'); h.textContent = t[0];
    const sub = document.createElement('p'); sub.className = 'dv-k-note'; sub.textContent = t[1];
    const v = document.createElement('p'); v.className = 'dv-k-val';
    v.dataset.source = 'byrole'; v.dataset.field = sc; v.dataset.where = 'role=' + d.role;
    const pv = prev[d.role] || {v: val(d), w: val(d) / max * 100};
    tween(v, val(d), short, A ? 0 : pv.v);
    window.DV_ROLE_PREV[d.role] = {v: val(d), w: Math.max(2, val(d) / max * 100)};
    const meta = document.createElement('p'); meta.className = 'dv-k-note';
    const n = document.createElement('span'); n.textContent = d.n; n.dataset.source = 'byrole'; n.dataset.field = 'n'; n.dataset.where = 'role=' + d.role;
    const sh = document.createElement('span'); sh.textContent = d.share + '%'; sh.dataset.source = 'byrole'; sh.dataset.field = 'share'; sh.dataset.where = 'role=' + d.role;
    meta.append(n, ' ' + S.PIECES + (ZH ? '・佔總價值 ' : ' · '), sh, ZH ? '' : ' of total value');
    const bar = document.createElement('div'); bar.className = 'dv-role-bar';
    const fill = document.createElement('div'); bar.appendChild(fill);
    widthFrom(fill, A ? 0 : pv.w, Math.max(2, val(d) / max * 100));
    const top = document.createElement('p'); top.className = 'dv-role-top';
    const tl = document.createElement('b'); tl.textContent = ZH ? '代表作：' : 'Key projects: ';
    top.append(tl, d.top);
    const mk = document.createElement('p'); mk.className = 'dv-role-mk'; mk.textContent = t[2];
    const hint = document.createElement('p'); hint.className = 'dv-role-hint';
    hint.textContent = window.DV_ROLE === d.role ? (ZH ? '✓ 明細已篩選・再點一次取消' : '✓ Log filtered · click again to clear') : (ZH ? '點選查看這個角色的全部明細 →' : 'Click to see every deliverable →');
    card.append(k, h, sub, v, meta, bar, top, mk, hint);
    card.tabIndex = 0; card.setAttribute('role', 'button');
    card.setAttribute('aria-pressed', String(window.DV_ROLE === d.role));
    card.classList.toggle('on', window.DV_ROLE === d.role);
    const go = () => {
      window.DV_ROLE = window.DV_ROLE === d.role ? '' : d.role;
      dash.draw('roles'); dash.draw('log'); dash.draw('log_count');
      if (window.DV_ROLE && window.DV_TAB) { window.DV_TAB('log'); const t = document.getElementById('tabs'); if (t) t.scrollIntoView({behavior: 'smooth', block: 'start'}); }
    };
    card.onclick = go;
    card.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    el.appendChild(card);
  });
});
const ROLE_CATS = {photo: ['SHOOT_OWN', 'SHOOT_SM', 'PHOTO_PROD'], video: ['V_ORIG', 'V_RECAP', 'V_TAST', 'V_ADAPT', 'V_SIZE'], pack: ['LABEL_NEW', 'LABEL_UPD', 'MERCH'], digital: ['AD', 'SOCIAL', 'WARN', 'RESIZE'], graphic: ['KV', 'POSM', 'MENU', 'POSTER', 'LARGE', 'DM', 'INVITE', 'EDM'], support: ['RETOUCH', 'FILE', 'PPT']};
const SC = ZH ? {
  floor: ['保守底線', '每一筆都改用接案市場的低～中價計算，影片與拍攝也一樣。這是最難被挑戰的數字。'],
  value: ['主數字', '代理商價格表有的項目用代理商單價，其他用台灣市場行情中位數。建議作為正式數字。'],
  upper: ['上限', '價格表沒有的設計工作也比照代理商收費：原創設計每件 NT$20,000、修改與延伸每件 NT$10,000。代表全部交給代理商時可能的報價。'],
  agency_prod: '代理商內容製作預算（角瓶＋HOS）', agency_total: '代理商整份 retainer（角瓶＋HOS）',
  x1: '代理商內容製作預算的 ', x2: ' 倍・整份 retainer 的 ', x3: ' 倍'
} : {
  floor: ['Conservative floor', 'Every line re-priced at low-to-mid freelance market rates, videos and shoots included. The hardest number to challenge.'],
  value: ['Main figure', 'Agency rate card where a line exists, Taiwan market midpoint for everything else. Recommended as the official number.'],
  upper: ['Upper bound', 'Unlisted design work priced like the agency too: NT$20,000 per original design, NT$10,000 per revision or extension. What a full agency quote could look like.'],
  agency_prod: 'Agency content budget (Kakubin + HOS)', agency_total: 'Full agency retainer (Kakubin + HOS)',
  x1: '', x2: '× the agency content budget · ', x3: '× the full retainer'
};
window.DV_SC = window.DV_SC || 'value';
document.querySelectorAll('.dv-sc').forEach(b => b.addEventListener('click', () => {
  if (window.DV_SC === b.dataset.sc) return;
  window.DV_SC = b.dataset.sc;
  document.querySelectorAll('.dv-sc').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
  dash.draw('scen'); dash.draw('roles');
}));
dash.draw('scen', el => {
  const r = dash.data('scenarios'); el.replaceChildren();
  if (r.status !== 'ok') { el.textContent = r.status === 'error' ? S.FAILED : '—'; return; }
  const sc = window.DV_SC || 'value';
  const row = r.data.find(d => d.scenario === sc); if (!row) { el.textContent = '—'; return; }
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const mark = (e, f, where) => { e.dataset.source = 'scenarios'; e.dataset.field = f; e.dataset.where = 'scenario=' + where; return e; };
  const A = fresh(el), P = window.DV_SCEN_PREV;
  const top = mk('div', 'dv-scen-top');
  const lab = mk('p', 'dv-k-label', SC[sc][0]);
  const big = mark(mk('p', 'dv-scen-big'), 'total', sc);
  tween(big, row.total, short, A ? 0 : (P ? P.total : row.total));
  const bx1 = mark(mk('b'), 'x_prod', sc), bx2 = mark(mk('b'), 'x_retainer', sc);
  tween(bx1, row.x_prod, x => d3.format('.1f')(x), A ? 0 : (P ? P.x_prod : row.x_prod));
  tween(bx2, row.x_retainer, x => d3.format('.2f')(x), A ? 0 : (P ? P.x_retainer : row.x_retainer));
  const xs = mk('p', 'dv-scen-x');
  xs.append(SC.x1, bx1, SC.x2, bx2, SC.x3);
  window.DV_SCEN_PREV = row;
  if (!A && P && P.scenario !== sc) { top.classList.add('dv-swap'); }
  const desc = mk('p', 'dv-k-note', SC[sc][1]);
  top.append(lab, big, xs, desc);
  const bars = mk('div', 'dv-sbars');
  const items = [
    {k: SC.agency_prod, v: row.agency_prod, cls: 'ag', f: 'agency_prod', w: sc},
    {k: SC.agency_total, v: row.agency_total, cls: 'ag', f: 'agency_total', w: sc},
    ...r.data.map(d => ({k: SC[d.scenario][0], v: d.total, cls: d.scenario === sc ? 'sel' : 'oth', f: 'total', w: d.scenario}))
  ];
  const max = d3.max(items, d => d.v);
  items.forEach((d, i) => {
    const rw = mk('div', 'dv-sbar ' + d.cls);
    const t = mk('div', 'dv-sbar-t'); const f = mk('div', 'dv-sbar-f'); t.appendChild(f);
    if (A) f.style.transitionDelay = (i * 70) + 'ms';
    const pct = Math.max(1, d.v / max * 100);
    widthFrom(f, A ? 0 : pct, pct);
    rw.append(mk('span', 'dv-sbar-k', d.k), t, mark(mk('span', 'dv-sbar-v', short(d.v)), d.f, d.w));
    bars.appendChild(rw);
  });
  el.append(top, bars);
});
dash.draw('market', tb => {
  const r = dash.data('market'); tb.replaceChildren();
  if (r.status !== 'ok') return;
  r.data.forEach(d => {
    const tr = document.createElement('tr'); tr.dataset.key = d.cat;
    const td = (txt, cls) => { const c = document.createElement('td'); if (cls) c.className = cls; c.textContent = txt; tr.appendChild(c); return c; };
    td(d.label);
    td(ntd(d.mk_low) + '–' + ntd(d.mk_high) + ' / ' + d.unit_label, 'n');
    const u = td(ntd(d.used), 'n');
    if (d.basis === 'Agency rate card') { const s = document.createElement('div'); s.className = 'dv-k-note'; s.textContent = S.RC; u.appendChild(s); }
    td(d.agency ? ntd(d.agency) : '—', 'n');
    td(d3.format(',')(d.n), 'n');
    const sc = document.createElement('td');
    if (/^https:\/\//.test(d.src_url)) { const a = document.createElement('a'); a.href = d.src_url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = d.src_name; sc.appendChild(a); } else sc.textContent = d.src_name;
    tr.appendChild(sc);
    tb.appendChild(tr);
  });
});
