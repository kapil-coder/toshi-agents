// Toshi Bot v3.8 rev C (02-12-2026): Excel (.xlsx/.xlsm) and Word (.docx) preview as HTML, with no extra software.
// v3.10 rev P (12-12-2026): PowerPoint (.pptx) preview too: slides with text, pictures and tables at their places (no LibreOffice needed).
// Reads the zip with Node's own zlib. Dates show as dd-mm-yyyy.
'use strict';
const zlib = require('zlib');

function readZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Not a valid Office file');
  const n = buf.readUInt16LE(eocd + 10); let p = buf.readUInt32LE(eocd + 16); const files = {};
  for (let k = 0; k < n; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nlen).toString('utf8');
    const raw = () => { const ln = buf.readUInt16LE(off + 26), lx = buf.readUInt16LE(off + 28), s = off + 30 + ln + lx, d = buf.slice(s, s + csize); return method === 8 ? zlib.inflateRawSync(d) : d; };
    files[name] = () => raw().toString('utf8'); files[name].buf = raw;
    p += 46 + nlen + xlen + clen;
  }
  return files;
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const unxml = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&');
const texts = x => [...String(x).matchAll(/<(?:\w+:)?t\b[^>]*>([\s\S]*?)<\/(?:\w+:)?t>/g)].map(m => unxml(m[1])).join('');
const attr = (tag, a) => { const m = new RegExp('\\b' + a + '="([^"]*)"').exec(tag); return m ? unxml(m[1]) : ''; };
const colNum = ref => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
const colName = n => { let s = ''; n++; while (n) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };

const PAGE = (title, body) => '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + '</title><style>' +
  'body{margin:0;font:13px/1.45 -apple-system,system-ui,sans-serif;color:#1d2b26;background:#fff}.tabs{position:sticky;top:0;background:#f4f6f5;border-bottom:1px solid #dde5e1;padding:6px;display:flex;gap:6px;overflow-x:auto;z-index:2}' +
  '.tabs a{border:1px solid #dde5e1;border-radius:7px;padding:3px 10px;text-decoration:none;color:#1d2b26;white-space:nowrap;background:#fff}h2{font-size:14px;margin:12px 8px 6px}.wrap{overflow:auto}' +
  'table{border-collapse:collapse;font-size:12.5px}td,th{border:1px solid #dde5e1;padding:3px 6px;white-space:nowrap;max-width:360px;overflow:hidden;text-overflow:ellipsis;vertical-align:top}th{background:#f4f6f5;color:#6b7a74;font-weight:600;position:sticky;top:0}' +
  'td.n{text-align:right}.rn{background:#f4f6f5;color:#6b7a74;text-align:right}.doc{max-width:820px;margin:0 auto;padding:16px}.doc p{margin:0 0 8px}.doc table td{white-space:normal}.note{color:#6b7a74;font-size:12px;margin:8px}' +
  '</style></head><body>' + body + '</body></html>';

function xlsxHtml(buf, title) {
  const z = readZip(buf), get = n => (z[n] ? z[n]() : '');
  const ss = [...get('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => texts(m[1]));
  const styles = get('xl/styles.xml'), custom = {};
  for (const m of styles.matchAll(/<numFmt\b[^>]*>/g)) custom[attr(m[0], 'numFmtId')] = attr(m[0], 'formatCode');
  const xfs = ((/<cellXfs\b[\s\S]*?<\/cellXfs>/.exec(styles) || [''])[0].match(/<xf\b[^>]*>/g) || []).map(t => attr(t, 'numFmtId'));
  const isDate = s => { const id = xfs[Number(s)]; if (id === undefined || id === '') return false; const k = Number(id); if ((k >= 14 && k <= 22) || (k >= 45 && k <= 47)) return true; const c = (custom[id] || '').replace(/"[^"]*"|\[[^\]]*\]/g, ''); return /[dy]/i.test(c) || (/m/i.test(c) && /[dy:h]/i.test(c)); };
  const fmtDate = v => { const ms = Math.round((Number(v) - 25569) * 864e5); if (!isFinite(ms)) return v; const d = new Date(ms), p = x => String(x).padStart(2, '0'); const t = Number(v) % 1 ? ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) : ''; return p(d.getUTCDate()) + '-' + p(d.getUTCMonth() + 1) + '-' + d.getUTCFullYear() + t; };
  const rels = {}; for (const m of get('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\b[^>]*>/g)) rels[attr(m[0], 'Id')] = attr(m[0], 'Target');
  const sheets = [...get('xl/workbook.xml').matchAll(/<sheet\b[^>]*>/g)].map(m => { let t = rels[attr(m[0], 'r:id')] || ''; t = t.replace(/^\/?xl\//, '').replace(/^\//, ''); return { name: attr(m[0], 'name'), file: 'xl/' + t }; }).slice(0, 12);
  let tabs = '', out = '';
  sheets.forEach((sh, si) => {
    const xml = get(sh.file); const grid = []; let maxC = 0, cut = false;
    for (const rm of xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
      const r = Number(attr(rm[1], 'r')) - 1; if (r >= 1000) { cut = true; break; }
      for (const cm of rm[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = attr(cm[1], 'r'), t = attr(cm[1], 't'), s = attr(cm[1], 's'), inner = cm[2] || '';
        const vm = /<v>([\s\S]*?)<\/v>/.exec(inner); let v = vm ? unxml(vm[1]) : '', num = false;
        if (t === 's') v = ss[Number(v)] ?? ''; else if (t === 'inlineStr') v = texts(inner); else if (t === 'b') v = v === '1' ? 'TRUE' : 'FALSE';
        else if (t !== 'str' && t !== 'e' && v !== '') { num = true; if (isDate(s)) { v = fmtDate(v); num = false; } else if (/\.\d{5,}/.test(v)) v = String(Math.round(Number(v) * 100) / 100); }
        const c = colNum(ref); if (c > 60) continue; maxC = Math.max(maxC, c + 1);
        (grid[r] = grid[r] || [])[c] = { v, num };
      }
    }
    let html = '<table><tr><th></th>' + Array.from({ length: maxC }, (_, i) => '<th>' + colName(i) + '</th>').join('') + '</tr>';
    for (let r = 0; r < grid.length; r++) { const row = grid[r]; if (!row) continue; html += '<tr><td class="rn">' + (r + 1) + '</td>' + Array.from({ length: maxC }, (_, c) => { const x = row[c]; return x ? '<td' + (x.num ? ' class="n"' : '') + ' title="' + esc(x.v) + '">' + esc(x.v) + '</td>' : '<td></td>'; }).join('') + '</tr>'; }
    html += '</table>';
    tabs += '<a href="#s' + si + '">' + esc(sh.name) + '</a>';
    out += '<h2 id="s' + si + '">' + esc(sh.name) + '</h2><div class="wrap">' + (maxC ? html : '<div class="note">Empty sheet</div>') + '</div>' + (cut ? '<div class="note">First 1000 rows shown. Use ⬇ Download for all.</div>' : '');
  });
  return PAGE(title, (sheets.length > 1 ? '<div class="tabs">' + tabs + '</div>' : '') + out + '<div class="note">Preview by Toshi Bot (values only; formulas, colours and charts not shown). Use ⬇ Download for the real file.</div>');
}

function docxHtml(buf, title) {
  const z = readZip(buf), xml = z['word/document.xml'] ? z['word/document.xml']() : '';
  const body = (/<w:body>([\s\S]*)<\/w:body>/.exec(xml) || ['', xml])[1];
  const para = p => { const t = texts(p); const st = attr((/<w:pStyle\b[^>]*>/.exec(p) || [''])[0], 'w:val'); if (/^Heading([1-3])$|^Title$/i.test(st)) { const lv = /Title/i.test(st) ? 1 : Number(st.slice(-1)); return '<h' + (lv + 1) + '>' + esc(t) + '</h' + (lv + 1) + '>'; } return t ? '<p>' + esc(t) + '</p>' : ''; };
  let out = '';
  for (const m of body.matchAll(/<w:tbl>([\s\S]*?)<\/w:tbl>|<w:p\b[\s\S]*?<\/w:p>/g)) {
    if (m[1] !== undefined) out += '<div class="wrap"><table>' + [...m[1].matchAll(/<w:tr\b[\s\S]*?<\/w:tr>/g)].map(r => '<tr>' + [...r[0].matchAll(/<w:tc\b[\s\S]*?<\/w:tc>/g)].map(c => '<td>' + [...c[0].matchAll(/<w:p\b[\s\S]*?<\/w:p>/g)].map(p => esc(texts(p[0]))).join('<br>') + '</td>').join('') + '</tr>').join('') + '</table></div>';
    else out += para(m[0]);
  }
  return PAGE(title, '<div class="doc">' + (out || '<p class="note">No text found.</p>') + '<div class="note">Preview by Toshi Bot (text and tables only). Use ⬇ Download for the real file.</div></div>');
}


// ---------- v3.10 rev P: PowerPoint ----------
const EMU = v => Number(v) || 0;
function relsOf(z, part) { // 'ppt/slides/slide1.xml' -> { rId: 'ppt/media/image1.png' }
  const dir = part.replace(/[^/]+$/, ''), rf = dir + '_rels/' + part.split('/').pop() + '.rels', out = {};
  if (!z[rf]) return out;
  for (const m of z[rf]().matchAll(/<Relationship\b[^>]*>/g)) {
    const id = attr(m[0], 'Id'), t = attr(m[0], 'Target'); if (!id || !t || attr(m[0], 'TargetMode') === 'External') continue;
    const parts = (t.startsWith('/') ? t.slice(1) : dir + t).split('/'), st = [];
    for (const x of parts) { if (x === '..') st.pop(); else if (x !== '.') st.push(x); }
    out[id] = st.join('/');
  }
  return out;
}
const xfrmOf = x => { const o = /<a:off\b[^>]*>/.exec(x), e = /<a:ext\b[^>]*cx=[^>]*>/.exec(x); return o && e ? { x: EMU(attr(o[0], 'x')), y: EMU(attr(o[0], 'y')), w: EMU(attr(e[0], 'cx')), h: EMU(attr(e[0], 'cy')) } : null; };
const phOf = x => { const m = /<p:ph\b[^>]*>/.exec(x); return m ? { type: attr(m[0], 'type') || 'body', idx: attr(m[0], 'idx') } : null; };
function layoutBoxes(z, layoutPart) { // placeholder positions from the slide layout (and its master)
  const boxes = []; if (!layoutPart || !z[layoutPart]) return boxes;
  const add = xml => { for (const m of xml.matchAll(/<p:sp\b[\s\S]*?<\/p:sp>/g)) { const ph = phOf(m[0]), xf = xfrmOf(m[0]); if (ph && xf) boxes.push({ ...ph, xf }); } };
  add(z[layoutPart]()); const master = Object.values(relsOf(z, layoutPart)).find(t => /slideMasters\/slideMaster\d+\.xml$/.test(t)); if (master && z[master]) add(z[master]());
  return boxes;
}
const findBox = (boxes, ph) => boxes.find(b => ph.idx && b.idx === ph.idx) || boxes.find(b => b.type === ph.type) || boxes.find(b => /title/i.test(ph.type) ? /title/i.test(b.type) : b.type === 'body');
function paraHtml(p, W) {
  const al = attr((/<a:pPr\b[^>]*>/.exec(p) || [''])[0], 'algn');
  const runs = [...p.matchAll(/<a:r>([\s\S]*?)<\/a:r>|<a:r\s[^>]*>([\s\S]*?)<\/a:r>|<a:br\b[^>]*\/>/g)].map(m => {
    if (!m[1] && !m[2]) return '<br>';
    const r = m[1] || m[2], pr = (/<a:rPr\b[^>]*\/?>(?:[\s\S]*?<\/a:rPr>)?/.exec(r) || [''])[0], t = texts(r); if (!t) return '';
    const sz = Number(attr(pr, 'sz')) || 0, col = (/<a:srgbClr\b[^>]*val="([0-9A-Fa-f]{6})"/.exec(pr) || [])[1];
    let st = (sz ? 'font-size:' + (sz / 100 * 12700 / W * 100).toFixed(2) + 'cqw;' : '') + (col ? 'color:#' + col + ';' : '');
    if (attr(pr, 'b') === '1') st += 'font-weight:700;'; if (attr(pr, 'i') === '1') st += 'font-style:italic;';
    return st ? '<span style="' + st + '">' + esc(t) + '</span>' : esc(t);
  }).join('');
  return '<p' + (al === 'ctr' ? ' style="text-align:center"' : al === 'r' ? ' style="text-align:right"' : '') + '>' + (runs || '&nbsp;') + '</p>';
}
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', bmp: 'image/bmp' };
function pptxHtml(buf, title) {
  const z = readZip(buf), pres = z['ppt/presentation.xml'] ? z['ppt/presentation.xml']() : '';
  const sz = /<p:sldSz\b[^>]*>/.exec(pres), W = sz ? EMU(attr(sz[0], 'cx')) : 12192000, H = sz ? EMU(attr(sz[0], 'cy')) : 6858000;
  const prel = relsOf(z, 'ppt/presentation.xml');
  let order = [...pres.matchAll(/<p:sldId\b[^>]*>/g)].map(m => prel[attr(m[0], 'r:id')]).filter(x => x && z[x]);
  if (!order.length) order = Object.keys(z).filter(k => /^ppt\/slides\/slide\d+\.xml$/.test(k)).sort((a, b) => parseInt(a.match(/\d+/g).pop()) - parseInt(b.match(/\d+/g).pop()));
  let budget = 25e6; // keep the page small enough for a phone
  const pct = (v, of) => (v / of * 100).toFixed(3) + '%';
  const slides = order.map((part, i) => {
    const xml = z[part](), rels = relsOf(z, part), lay = Object.values(rels).find(t => /slideLayouts\/slideLayout\d+\.xml$/.test(t)), boxes = layoutBoxes(z, lay);
    const bg = (/<p:bg>[\s\S]*?<a:srgbClr\b[^>]*val="([0-9A-Fa-f]{6})"/.exec(xml) || [])[1];
    const tree = (/<p:spTree>([\s\S]*)<\/p:spTree>/.exec(xml) || ['', xml])[1];
    let out = '', flow = 0;
    for (const m of tree.matchAll(/<p:sp\b[\s\S]*?<\/p:sp>|<p:pic\b[\s\S]*?<\/p:pic>|<p:graphicFrame\b[\s\S]*?<\/p:graphicFrame>/g)) {
      const x = m[0], ph = phOf(x); let xf = xfrmOf(x);
      if (!xf && ph) { const b = findBox(boxes, ph); if (b) xf = b.xf; }
      if (!xf) { xf = { x: W * 0.05, y: H * (0.1 + 0.15 * flow++), w: W * 0.9, h: H * 0.15 }; }
      const pos = 'left:' + pct(xf.x, W) + ';top:' + pct(xf.y, H) + ';width:' + pct(xf.w, W) + ';height:' + pct(xf.h, H);
      if (x.startsWith('<p:pic')) {
        const rid = (/<a:blip\b[^>]*r:embed="([^"]+)"/.exec(x) || [])[1], f = rid && rels[rid], ext = f ? f.split('.').pop().toLowerCase() : '';
        if (f && z[f] && MIME[ext]) { const b = z[f].buf(); if (b.length <= budget) { budget -= b.length; out += '<img class="el" style="' + pos + '" src="data:' + MIME[ext] + ';base64,' + b.toString('base64') + '" alt="">'; continue; } }
        out += '<div class="el ph" style="' + pos + '">🖼 picture</div>'; continue;
      }
      if (x.startsWith('<p:graphicFrame')) {
        const tbl = /<a:tbl>([\s\S]*?)<\/a:tbl>/.exec(x);
        if (tbl) out += '<div class="el tb" style="' + pos + '"><table>' + [...tbl[1].matchAll(/<a:tr\b[\s\S]*?<\/a:tr>/g)].map(r => '<tr>' + [...r[0].matchAll(/<a:tc\b[\s\S]*?<\/a:tc>/g)].map(c => '<td>' + [...c[0].matchAll(/<a:p\b[\s\S]*?<\/a:p>/g)].map(p => esc(texts(p[0]))).join('<br>') + '</td>').join('') + '</tr>').join('') + '</table></div>';
        else out += '<div class="el ph" style="' + pos + '">📊 chart / object</div>';
        continue;
      }
      const body = /<p:txBody>([\s\S]*?)<\/p:txBody>/.exec(x); if (!body || !texts(body[1]).trim()) continue;
      const fill = (/<p:spPr>[\s\S]*?<a:solidFill>\s*<a:srgbClr\b[^>]*val="([0-9A-Fa-f]{6})"[\s\S]*?<\/p:spPr>/.exec(x) || [])[1];
      const anc = attr((/<a:bodyPr\b[^>]*>/.exec(body[1]) || [''])[0], 'anchor');
      const isTitle = ph && /^(title|ctrTitle)$/.test(ph.type), centred = ph && /^(ctrTitle|subTitle)$/.test(ph.type);
      out += '<div class="el tx' + (isTitle ? ' ti' : '') + '" style="' + pos + (centred ? ';text-align:center' : '') + (fill ? ';background:#' + fill : '') + (anc === 'ctr' ? ';justify-content:center' : anc === 'b' ? ';justify-content:flex-end' : '') + '">' + [...body[1].matchAll(/<a:p\b[\s\S]*?<\/a:p>|<a:p\/>/g)].map(p => paraHtml(p[0], W)).join('') + '</div>';
    }
    return '<div class="sn">Slide ' + (i + 1) + ' / ' + order.length + '</div><div class="slide" style="aspect-ratio:' + W + '/' + H + (bg ? ';background:#' + bg : '') + '">' + out + '</div>';
  });
  const css = '<style>.deck{max-width:960px;margin:0 auto;padding:10px}.sn{color:#6b7a74;font-size:12px;margin:12px 2px 4px}.slide{position:relative;width:100%;background:#fff;border:1px solid #dde5e1;border-radius:6px;overflow:hidden;container-type:inline-size;box-shadow:0 1px 4px rgba(0,0,0,.08);font-size:1.6cqw}' +
    '.el{position:absolute;box-sizing:border-box;overflow:hidden}.tx{display:flex;flex-direction:column;padding:.4cqw .8cqw;line-height:1.2}.tx p{margin:0 0 .3em}.ti{font-weight:700;font-size:3cqw}img.el{object-fit:contain}' +
    '.ph{display:flex;align-items:center;justify-content:center;background:#f4f6f5;color:#6b7a74;border:1px dashed #c9d3ce;font-size:1.4cqw}.tb{overflow:auto}.tb table{width:100%;font-size:1.2cqw}.tb td{white-space:normal;max-width:none;padding:.2cqw .4cqw}</style>';
  return PAGE(title, css + '<div class="deck">' + (slides.join('') || '<p class="note">No slides found.</p>') + '<div class="note">Preview by Toshi Bot (' + order.length + ' slides: text, pictures, tables; fonts and effects may differ). Use ⬇ Download for the real file.</div></div>');
}

const msgPage = (title, msg) => PAGE(title, '<div class="doc"><h2>' + esc(title) + '</h2><p>' + esc(msg) + '</p></div>');

module.exports = { xlsxHtml, docxHtml, pptxHtml, msgPage, readZip };
