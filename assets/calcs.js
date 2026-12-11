dash.calc('summary', {
  title: (window.DV_S && window.DV_S.C_SUM_T) || 'Headline totals', description: (window.DV_S && window.DV_S.C_SUM_D) || 'Totals across all priced deliverables, plus the 2026 Kakubin + HOS retainer totals.', inputs: ['deliverables', 'retainer'],
  fn: (deliverables, retainer) => {
    const leaf = deliverables.filter(d => d.leaf);
    const sum = (a, f) => a.reduce((s, d) => s + (+f(d) || 0), 0);
    const total = sum(leaf, d => d.value);
    const agency_total = sum(retainer, r => r.amount);
    const agency_prod = sum(retainer.filter(r => r.compared), r => r.amount);
    return [{
      total, floor: sum(leaf, d => d.floor),
      rate_card: sum(leaf.filter(d => d.basis === 'Agency rate card'), d => d.value),
      market: sum(leaf.filter(d => d.basis === 'Market benchmark'), d => d.value),
      priced_n: sum(leaf.filter(d => d.value > 0), d => d.qty),
      projects: deliverables.filter(d => d.level === '主案').length,
      tasks: deliverables.length,
      brands: new Set(deliverables.map(d => d.brand)).size,
      rev_n: leaf.filter(d => d.cat === 'REV').length,
      agency_total, agency_prod, agency_excluded: agency_total - agency_prod,
      multiple: Math.round(total / agency_prod * 10) / 10,
      per_month: Math.round(total / 12),
      upper: sum(leaf, d => d.upper)
    }];
  }
});
dash.calc('compare', {
  title: 'Same-brand comparison', inputs: ['deliverables', 'retainer'],
  fn: (deliverables, retainer) => {
    const groups = [
      {group: 'Kakubin', agency: 'Kakubin (角瓶)', brands: ['Kakubin']},
      {group: 'HOS', agency: 'House of Suntory (HOS)', brands: ['Hibiki', 'Yamazaki', 'Hakushu']}
    ];
    return groups.map(g => {
      const prod = retainer.filter(r => r.brand === g.agency && r.compared);
      const pieces = prod.reduce((s, r) => { const m = /×(\d+)/.exec(r.item); return s + (m ? +m[1] : 0); }, 0);
      const mine = deliverables.filter(d => d.leaf && d.value > 0 && g.brands.includes(d.brand));
      return {group: g.group, agency_prod: prod.reduce((s, r) => s + r.amount, 0), agency_pieces: pieces,
        dino_value: mine.reduce((s, d) => s + d.value, 0), dino_n: mine.reduce((s, d) => s + d.qty, 0),
        dino_rate_card: mine.filter(d => d.basis === 'Agency rate card').reduce((s, d) => s + d.value, 0)};
    });
  }
});
dash.calc('retainer_sections', {
  title: 'Retainer by section', inputs: ['retainer'],
  fn: (retainer) => {
    const order = ['Content production', 'Account management', 'Social PR / seeding', 'Paid media', 'Renewal adjustment'];
    return order.map(s => ({section: s, compared: s === 'Content production',
      amount: retainer.filter(r => r.section === s).reduce((t, r) => t + r.amount, 0)}));
  }
});
dash.calc('bycat', {
  title: 'Value by deliverable type', inputs: ['deliverables', 'rates'],
  fn: (deliverables, rates) => rates.map(r => {
    const rows = deliverables.filter(d => d.leaf && d.cat === r.cat);
    return {cat: r.cat, label: window.DV_LANG === 'zh-TW' ? r.zh : r.en, basis: r.basis, unit: r.unit,
      n: rows.reduce((s, d) => s + d.qty, 0), value: rows.reduce((s, d) => s + d.value, 0),
      floor: rows.reduce((s, d) => s + d.floor, 0), note: r.basis_note};
  }).filter(r => r.n > 0).sort((a, b) => b.value - a.value || b.n - a.n)
});
dash.calc('bymonth', {
  title: 'Value by month', inputs: ['deliverables'],
  fn: (deliverables) => d3.range(1, 13).map(m => {
    const rows = deliverables.filter(d => d.leaf && d.month === m);
    const rc = rows.filter(d => d.basis === 'Agency rate card').reduce((s, d) => s + d.value, 0);
    const mk = rows.filter(d => d.basis === 'Market benchmark').reduce((s, d) => s + d.value, 0);
    return {month: m, rate_card: rc, market: mk, total: rc + mk};
  })
});
dash.calc('bybrand', {
  title: 'Value by brand', inputs: ['deliverables'],
  fn: (deliverables) => Array.from(d3.rollup(deliverables.filter(d => d.leaf && d.value > 0), v => ({
    value: d3.sum(v, d => d.value), n: d3.sum(v, d => d.qty)}), d => d.brand),
    ([brand, o]) => ({brand, value: o.value, n: o.n})).sort((a, b) => b.value - a.value)
});
dash.calc('byrole', {
  title: 'Six outsourced roles', inputs: ['deliverables'],
  fn: (deliverables) => {
    const roles = [
      ['photo', ['SHOOT_OWN', 'SHOOT_SM', 'PHOTO_PROD']],
      ['video', ['V_ORIG', 'V_RECAP', 'V_TAST', 'V_ADAPT', 'V_SIZE']],
      ['pack', ['LABEL_NEW', 'LABEL_UPD', 'MERCH']],
      ['digital', ['AD', 'SOCIAL', 'WARN', 'RESIZE']],
      ['graphic', ['KV', 'POSM', 'MENU', 'POSTER', 'LARGE', 'DM', 'INVITE', 'EDM']],
      ['support', ['RETOUCH', 'FILE', 'PPT']]
    ];
    const leaf = deliverables.filter(d => d.leaf && d.value > 0);
    const total = leaf.reduce((s, d) => s + d.value, 0);
    return roles.map(([role, cats]) => {
      const rows = leaf.filter(d => cats.includes(d.cat));
      const byProj = new Map();
      rows.forEach(d => byProj.set(d.project, (byProj.get(d.project) || 0) + d.value));
      const top = [...byProj.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(e => e[0]).join(' · ');
      const value = rows.reduce((s, d) => s + d.value, 0);
      return {role, value, floor: rows.reduce((s, d) => s + (d.floor || 0), 0), upper: rows.reduce((s, d) => s + (d.upper || 0), 0),
        n: rows.reduce((s, d) => s + d.qty, 0), share: Math.round(value / total * 1000) / 10, top};
    }).sort((a, b) => b.value - a.value);
  }
});
dash.calc('scenarios', {
  title: 'Three pricing scenarios', inputs: ['deliverables', 'retainer'],
  fn: (deliverables, retainer) => {
    const leaf = deliverables.filter(d => d.leaf);
    const prod = retainer.filter(r => r.compared).reduce((s, r) => s + r.amount, 0);
    const all = retainer.reduce((s, r) => s + r.amount, 0);
    return ['floor', 'value', 'upper'].map(sc => {
      const total = leaf.reduce((s, d) => s + (+d[sc] || 0), 0);
      return {scenario: sc, total, x_prod: Math.round(total / prod * 10) / 10, x_retainer: Math.round(total / all * 100) / 100, agency_prod: prod, agency_total: all};
    });
  }
});
dash.calc('market', {
  title: 'Taiwan market rates', inputs: ['rates', 'deliverables'],
  fn: (rates, deliverables) => rates.filter(r => r.mk_low != null).map(r => ({
    cat: r.cat, label: window.DV_LANG === 'zh-TW' ? r.zh : r.en,
    mk_low: r.mk_low, mk_high: r.mk_high, unit_label: window.DV_LANG === 'zh-TW' ? r.mk_unit_zh : r.mk_unit_en,
    used: r.unit, agency: r.agency_unit, basis: r.basis, src_name: r.src_name, src_url: r.src_url,
    n: deliverables.filter(d => d.leaf && d.cat === r.cat).reduce((s, d) => s + d.qty, 0)
  })).filter(r => r.n > 0).sort((a, b) => (b.used * b.n) - (a.used * a.n))
});
