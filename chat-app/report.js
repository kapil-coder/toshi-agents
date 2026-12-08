// Toshi Bot v3.7 rev B (08-12-2026, + Claude login tile): daily / weekly graphical report (% ratios, change vs 7-day average). No Claude used to build it.
'use strict';

// Tile definitions. good: which direction is good ('up' | 'down' | ''), warn/bad: thresholds in %.
const TILES = [
  { key: 'followups', name: 'Follow-ups on time', src: 'CRM', good: 'up', warn: 80, bad: 60 },
  { key: 'quotes', name: 'Quotes approved same day', src: 'CRM', good: 'up', warn: 80, bad: 60 },
  { key: 'feedback', name: 'CRM feedback fixed', src: 'CRM', good: 'up', warn: 70, bad: 40 },
  { key: 'tasks', name: 'Bot tasks done / tried', src: 'Toshi Bot', good: 'up', warn: 90, bad: 75 },
  { key: 'sched', name: 'Schedules on time', src: 'Toshi Bot', good: 'up', warn: 90, bad: 75 },
  { key: 'failed', name: 'Runs failed', src: 'Toshi Bot', good: 'down', warn: 1, bad: 2, count: true },
  { key: 'crmUp', name: 'Prabhu CRM uptime', src: 'Uptime', good: 'up', warn: 99, bad: 95 },
  { key: 'macUp', name: 'Mac mini online', src: 'Uptime', good: 'up', warn: 99, bad: 95 },
  { key: 'claude', name: 'Claude use vs 7-day avg', src: 'Usage', good: '', warn: 150, bad: 250, invert: true },
  { key: 'login', name: 'Claude login: din baaki', src: 'Claude', good: '', warn: 7, bad: 3, days: true }, // v3.10 rev F: long token days left (0 = login error)
];

const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const avg = l => { const v = l.filter(x => typeof x === 'number'); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

function status(t, v) {
  if (v === null || v === undefined) return 'none';
  if (t.days) return v <= t.bad ? 'bad' : v <= t.warn ? 'warn' : 'ok';
  if (t.count) return v >= t.bad ? 'bad' : v >= t.warn ? 'warn' : 'ok';
  if (t.invert) return v >= t.bad ? 'bad' : v >= t.warn ? 'warn' : 'ok';
  return v < t.bad ? 'bad' : v < t.warn ? 'warn' : 'ok';
}

// history: previous snapshots [{ d, v: {key: value} }], oldest first
function tileRows(snap, history) {
  return TILES.map(t => {
    const v = snap.v[t.key], base = avg(history.slice(-7).map(h => h.v[t.key]));
    const delta = v !== null && v !== undefined && base !== null ? Math.round((v - base) * 10) / 10 : null;
    const better = delta === null || !t.good ? null : (t.good === 'up' ? delta >= 0 : delta <= 0);
    return { ...t, v, delta, better, st: status(t, v), note: (snap.notes || {})[t.key] || '' };
  });
}

function bars(values, max) {
  const m = max || Math.max(1, ...values.filter(x => typeof x === 'number'));
  return '<div class="spark">' + values.map(x => '<i style="height:' + (typeof x === 'number' ? Math.max(4, Math.round((x / m) * 100)) : 2) + '%" title="' + (x ?? '—') + '"></i>').join('') + '</div>';
}

function render(kind, snap, history) {
  const rows = tileRows(snap, history);
  const fmt = (t, v) => (v === null || v === undefined ? '—' : t.count ? String(v) : t.days ? v + ' din' : v + '%');
  const tiles = rows.map(r => {
    const d = r.delta === null ? '<span class="mut">new</span>' : '<span class="' + (r.better === null ? 'mut' : r.better ? 'up' : 'dn') + '">' + (r.delta >= 0 ? '▲ ' : '▼ ') + Math.abs(r.delta) + (r.count ? '' : r.days ? ' din' : '%') + ' vs 7-din avg</span>';
    const w = r.v === null || r.v === undefined ? 0 : Math.min(100, r.count ? r.v * 25 : r.days ? r.v * 100 / 365 : r.invert ? (r.v / 3) : r.v);
    return '<div class="tile ' + r.st + '"><div class="k">' + esc(r.name) + ' <small>' + esc(r.src) + '</small></div><div class="v">' + fmt(r, r.v) + '</div>' + d +
      '<div class="bar"><i style="width:' + w + '%"></i></div>' + (r.note ? '<div class="nt">' + esc(r.note) + '</div>' : '') + '</div>';
  }).join('');
  // "Aaj ke kaam": red first, then biggest drops
  const todo = rows.filter(r => r.v !== null && r.v !== undefined && (r.st === 'bad' || r.better === false))
    .sort((a, b) => (a.st === 'bad' ? 0 : 1) - (b.st === 'bad' ? 0 : 1) || (a.delta ?? 0) - (b.delta ?? 0)).slice(0, 3)
    .map(r => '<li><b>' + esc(r.name) + ': ' + fmt(r, r.v) + '</b>' + (r.delta !== null && !r.days ? ' (' + (r.delta >= 0 ? '▲' : '▼') + Math.abs(r.delta) + '%)' : '') + (r.note ? ' · ' + esc(r.note) : '') + '</li>').join('');
  const leads = history.slice(-6).map(h => h.raw && h.raw.leads_new).concat([snap.raw && snap.raw.leads_new]);
  let trend = '';
  if (kind === 'weekly') { // 4 weeks per tile, from the daily snapshots
    const weeks = [3, 2, 1, 0].map(w => history.concat([snap]).slice(-7 * (w + 1), w ? -7 * w : undefined));
    trend = '<h2>4 hafton ka trend</h2><div class="tr">' + TILES.filter(t => !t.invert && !t.count && !t.days).map(t => '<div><div class="k">' + esc(t.name) + '</div>' + bars(weeks.map(wk => { const a = avg(wk.map(h => h.v[t.key])); return a === null ? null : Math.round(a); }), 100) + '</div>').join('') + '</div>';
  }
  const title = kind === 'weekly' ? '📅 Weekly report · week to ' + snap.label : '🌅 Daily report · ' + snap.label;
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + '</title><style>' +
    ':root{--bg:#f4f6f5;--card:#fff;--ink:#1d2b26;--mut:#6b7a74;--g:#2f9e7f;--line:#dde5e1;--amb:#e0a92e;--red:#c9473f;--blu:#2b6cb0}' +
    '@media (prefers-color-scheme:dark){:root{--bg:#121816;--card:#1b2320;--ink:#e6efeb;--mut:#93a39c;--line:#2a3531}}' +
    'body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.5 -apple-system,system-ui,sans-serif}.w{max-width:900px;margin:0 auto;padding:14px 16px}' +
    'h1{font-size:17px;margin:4px 0}h2{font-size:14.5px;margin:14px 0 6px}.sub,.mut,small{color:var(--mut)}.sub{font-size:12px}' +
    '.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-top:10px}.tile{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px;border-left:4px solid var(--line)}' +
    '.tile.ok{border-left-color:var(--g)}.tile.warn{border-left-color:var(--amb)}.tile.bad{border-left-color:var(--red)}.k{font-size:12px;color:var(--mut)}.v{font-size:22px;font-weight:700}' +
    '.up{color:var(--g);font-size:12px;font-weight:600}.dn{color:var(--red);font-size:12px;font-weight:600}.mut{font-size:12px}.nt{font-size:11.5px;color:var(--mut);margin-top:3px}' +
    '.bar{height:7px;border-radius:4px;background:var(--line);overflow:hidden;margin-top:5px}.bar i{display:block;height:100%;background:var(--g)}.warn .bar i{background:var(--amb)}.bad .bar i{background:var(--red)}' +
    '.spark{display:flex;align-items:flex-end;gap:3px;height:42px}.spark i{flex:1;background:var(--blu);opacity:.75;border-radius:2px 2px 0 0}.tr{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px}' +
    'ul{padding-left:18px;margin:6px 0}.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 10px}' +
    '</style></head><body><div class="w"><h1>' + esc(title) + '</h1><div class="sub">Made ' + esc(snap.made) + ' IST by Toshi Bot · % ratios · ▲▼ = change vs average of the 7 days before' + (snap.crmAt ? ' · CRM numbers from Prabhu Bot ' + esc(snap.crmAt) : ' · ⚠️ CRM numbers not received yet') + '</div>' +
    '<h2>Aaj ke kaam</h2><div class="card">' + (todo ? '<ul>' + todo + '</ul>' : '✅ Sab theek. Koi % gira nahi.') + '</div>' +
    '<div class="tiles">' + tiles + '</div>' +
    '<h2>Naye leads (7 din)</h2>' + bars(leads) + trend + '</div></body></html>';
}

function summaryLine(snap, history) {
  const rows = tileRows(snap, history).filter(r => r.v !== null && r.v !== undefined);
  const bad = rows.filter(r => r.st === 'bad').map(r => r.name + ' ' + r.v + (r.count ? '' : r.days ? ' din' : '%'));
  return bad.length ? '🔴 ' + bad.slice(0, 2).join(', ') : '✅ ' + rows.filter(r => r.st === 'ok').length + '/' + rows.length + ' green';
}

module.exports = { TILES, pct, render, summaryLine, tileRows };
