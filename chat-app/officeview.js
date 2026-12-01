// Toshi Bot v3.8 rev C (02-12-2026): Excel (.xlsx/.xlsm) and Word (.docx) preview as HTML, with no extra software.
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
    files[name] = () => { const ln = buf.readUInt16LE(off + 26), lx = buf.readUInt16LE(off + 28), s = off + 30 + ln + lx, d = buf.slice(s, s + csize); return (method === 8 ? zlib.inflateRawSync(d) : d).toString('utf8'); };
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

const msgPage = (title, msg) => PAGE(title, '<div class="doc"><h2>' + esc(title) + '</h2><p>' + esc(msg) + '</p></div>');

module.exports = { xlsxHtml, docxHtml, msgPage, readZip };
