#!/usr/bin/env node
// Toshi Bot wa-send v1.2 (25-12-2026: verify by the LAST outgoing message, not by a count — long chats keep a fixed number of messages on screen, so the count did not grow and good sends showed 'dikha nahi'; unsure = never retried) — was v1.1 (22-12-2026), v1.0 (20-12-2026) — fixed program (no AI) that sends ONE WhatsApp message through
// WhatsApp Web in the WhatsApp Bot's own hidden Chrome (Kapil's personal number). Called only by the app's WA queue.
// Why: clicks by the browser tool time out on WhatsApp Web ("element not stable"). This program never needs a
// stable element: it opens the chat with WhatsApp's own link (send?phone=), uses real key presses, and checks the result.
//   node scripts/wa-send.js <job.json>      job: { mode: send|check|render, port, base, phone|group, text, file, shot, out }
// Prints ONE JSON line: { ok, step, header, tick, err }
'use strict';
const fs = require('fs'), path = require('path');
const job = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const PORT = Number(job.port), BASE = (job.base || 'https://web.whatsapp.com').replace(/\/$/, '');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const out = o => { process.stdout.write(JSON.stringify(o) + '\n'); process.exit(o.ok ? 0 : 1); };
const http = (p, method = 'GET', ms = 6000) => fetch('http://127.0.0.1:' + PORT + p, { method, signal: AbortSignal.timeout(ms) });

class CDP {
  constructor(url) { this.url = url; this.id = 0; this.wait = new Map(); }
  open() { return new Promise((res, rej) => { const ws = this.ws = new WebSocket(this.url); const t = setTimeout(() => rej(new Error('browser did not answer')), 8000);
    ws.onopen = () => { clearTimeout(t); res(); }; ws.onerror = () => { clearTimeout(t); rej(new Error('could not reach the WhatsApp browser')); };
    ws.onmessage = m => { if (process.env.WA_DEBUG) process.stderr.write('< ' + String(m.data).slice(0, 150) + '\n'); let j; try { j = JSON.parse(m.data); } catch { return; } const w = this.wait.get(j.id); if (w) { this.wait.delete(j.id); j.error ? w.rej(new Error(j.error.message)) : w.res(j.result || {}); } }; }); }
  send(method, params = {}, ms = 15000) { const id = ++this.id; return new Promise((res, rej) => { this.wait.set(id, { res, rej }); this.ws.send(JSON.stringify({ id, method, params })); setTimeout(() => { if (this.wait.delete(id)) rej(new Error(method + ' timeout')); }, ms); }); }
  async eval(expr) { const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result ? r.result.value : undefined; }
  close() { try { this.ws.close(); } catch {} }
}

// what is on the screen (selectors kept loose: WhatsApp changes its page often)
const STATE = `(() => { const q = s => document.querySelector(s), t = (document.body && document.body.innerText) || '';
  if (q('canvas[aria-label*="QR" i], canvas[aria-label*="scan" i], [data-ref] canvas, div[data-ref]') || /use whatsapp on your computer|scan the qr|log in with phone number|link with phone number/i.test(t)) return 'qr';
  if (/phone number shared via url is invalid|number .* not on whatsapp/i.test(t)) return 'invalid';
  if (/whatsapp is open in another window/i.test(t)) return 'other-window';
  if (q('#main footer [contenteditable="true"], #main [contenteditable="true"][data-tab]')) return 'chat';
  if (q('#side, #pane-side')) return 'list';
  return 'loading'; })()`;
const COMPOSE = `document.querySelector('#main footer [contenteditable="true"]') || [...document.querySelectorAll('#main [contenteditable="true"]')].pop()`;
const HEADER = `(() => { const h = document.querySelector('#main header'); if (!h) return ''; const s = h.querySelector('span[title], span[dir="auto"]'); return ((s && (s.getAttribute('title') || s.innerText)) || h.innerText || '').split('\\n')[0].trim(); })()`;
const OUTS = `(() => { const l = [...document.querySelectorAll('#main .message-out, #main [class*="message-out"], #main [data-id^="true_"]')].filter((e, i, a) => !a.some(o => o !== e && o.contains(e)));
  const fresh = l.filter(e => !e.hasAttribute('data-toshi-old')).map(e => e.innerText.replace(/\\s+/g, ' ').trim().slice(-400)); const x = l[l.length - 1];
  const ic = x ? [...x.querySelectorAll('[data-icon]')].map(e => e.getAttribute('data-icon')).join(',') : '';
  return { n: l.length, fresh, id: x ? (x.getAttribute('data-id') || (x.closest('[data-id]') || x.querySelector('[data-id]') || { getAttribute: () => '' }).getAttribute('data-id') || '') : '', text: x ? x.innerText.replace(/\\s+/g, ' ').trim().slice(-400) : '', icons: ic }; })()`;
const center = sel => `(() => { const e = ${sel}; if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`;

async function waitState(c, want, ms) { const end = Date.now() + ms; let s = ''; while (Date.now() < end) { s = await c.eval(STATE).catch(() => 'loading'); if (want.includes(s) || s === 'qr' || s === 'invalid' || s === 'other-window') return s; await sleep(1000); } return s || 'loading'; }
async function click(c, sel) { const p = await c.eval(center(sel)); if (!p) return false;
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 }); return true; }
async function key(c, k) { const code = { Enter: 13, Escape: 27 }[k]; const ex = k === 'Enter' ? { text: '\r', unmodifiedText: '\r' } : {};
  await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code, ...ex });
  await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code }); }
const norm = s => String(s || '').replace(/\s+/g, ' ').trim();

async function waTab() { // the one WhatsApp tab (opened if missing)
  let l = await (await http('/json/list')).json(); let t = l.find(x => x.type === 'page' && x.url.startsWith(BASE));
  if (!t) { t = await (await http('/json/new?' + BASE + '/', 'PUT')).json(); }
  return t;
}
async function shot(c, file) { if (!file) return; try { const r = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 60 }); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); } catch {} }

async function render() { // HTML file -> PNG photo (heatmap etc.), in a separate tab that is closed again
  const t = await (await http('/json/new?about:blank', 'PUT')).json(); const c = new CDP(t.webSocketDebuggerUrl); await c.open();
  try { await c.send('Runtime.runIfWaitingForDebugger', {}, 3000).catch(() => {}); await c.send('Page.enable'); await c.send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 2, mobile: false });
    await c.send('Page.navigate', { url: 'file://' + path.resolve(job.file) }); await sleep(3500);
    const h = Math.min(6000, Math.max(600, await c.eval('Math.ceil(document.documentElement.scrollHeight)') || 900));
    const r = await c.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: 1200, height: h, scale: 1 } }, 30000);
    fs.mkdirSync(path.dirname(job.out), { recursive: true }); fs.writeFileSync(job.out, Buffer.from(r.data, 'base64')); return out({ ok: true, step: 'render', file: job.out });
  } finally { c.close(); http('/json/close/' + t.id).catch(() => {}); }
}

(async () => {
  if (job.mode === 'render') return render();
  const t = await waTab(); const c = new CDP(t.webSocketDebuggerUrl); await c.open();
  try {
    await c.send('Runtime.runIfWaitingForDebugger', {}, 3000).catch(() => {}); // a tab opened while another tool is attached may wait for a debugger
    await c.send('Page.enable'); await c.send('Runtime.enable'); await c.send('Page.bringToFront').catch(() => {});
    if (job.mode === 'check') { // health check: nothing is sent, the page is not reloaded if WhatsApp is already open
      if (!t.url.startsWith(BASE)) await c.send('Page.navigate', { url: BASE + '/' });
      const s = await waitState(c, ['list', 'chat'], 60000); await shot(c, job.shot);
      return out(s === 'list' || s === 'chat' ? { ok: true, step: 'check' } : { ok: false, step: 'check', err: s === 'qr' ? 'WhatsApp login nahi hai (QR code)' : s === 'other-window' ? 'WhatsApp doosri window mein khula hai' : 'WhatsApp load nahi hua (60 sec)' });
    }
    // 1) open the chat — by number: WhatsApp's own link (text pre-filled); group: type its name in WhatsApp's search
    const txt = String(job.text || '');
    if (job.phone) await c.send('Page.navigate', { url: BASE + '/send?phone=' + job.phone + (txt && !job.file ? '&text=' + encodeURIComponent(txt) : '') });
    else { if (!t.url.startsWith(BASE)) await c.send('Page.navigate', { url: BASE + '/' }); }
    let s = await waitState(c, job.phone ? ['chat'] : ['list', 'chat'], 75000);
    if (s === 'qr') { await shot(c, job.shot); return out({ ok: false, step: 'open', err: 'WhatsApp login nahi hai (QR code)', login: true }); }
    if (s === 'invalid') { await shot(c, job.shot); return out({ ok: false, step: 'open', err: 'Yeh number WhatsApp par nahi hai: ' + job.phone, noRetry: true }); }
    if (s === 'other-window') { await shot(c, job.shot); return out({ ok: false, step: 'open', err: 'WhatsApp doosri window mein khula hai (Use here dabana hoga)' }); }
    if (job.group) {
      await key(c, 'Escape');
      const box = `document.querySelector('#side [contenteditable="true"], #side input[type="text"], [aria-label*="Search" i][contenteditable="true"], input[aria-label*="Search" i]')`;
      if (!(await click(c, box))) return out({ ok: false, step: 'search', err: 'search box nahi mila' });
      await c.send('Input.insertText', { text: job.group }); await sleep(2500); await key(c, 'Enter');
      s = await waitState(c, ['chat'], 15000);
    }
    if (s !== 'chat') { await shot(c, job.shot); return out({ ok: false, step: 'open', err: 'chat nahi khula (' + s + ')' }); }
    await sleep(1500); const header = await c.eval(HEADER);
    if (job.group && norm(header).toLowerCase() !== norm(job.group).toLowerCase()) { await shot(c, job.shot); return out({ ok: false, step: 'header', header, err: 'galat chat khula ("' + header + '"), kuch nahi bheja', noRetry: true }); }
    await c.eval(`[...document.querySelectorAll('#main .message-out, #main [class*="message-out"], #main [data-id^="true_"]')].forEach(e => e.setAttribute('data-toshi-old', '1'))`); // v1.2: mark what is already there
    const before = await c.eval(OUTS);
    // 2) attachment (photo / PDF) with caption, or plain text
    if (job.file) {
      const isImg = /\.(png|jpe?g|webp|gif)$/i.test(job.file);
      const pick = `(() => { const l = [...document.querySelectorAll('input[type="file"]')]; return l.find(i => ${isImg ? "/image/.test(i.accept || '')" : "!/image|video/.test(i.accept || '') || (i.accept || '') === '*'"}) || null; })()`;
      let has = await c.eval(pick + ' !== null');
      const ATT = `document.querySelector('#main footer [data-icon="plus"], #main footer [data-icon="plus-rounded"], #main footer [data-icon="attach-menu-plus"], #main footer [data-icon="clip"], #main footer [title="Attach"], #main footer [aria-label="Attach"]')`;
      if (!has) { await click(c, `((${ATT}) && (${ATT}).closest('button, [role="button"]')) || (${ATT})`); await sleep(1200); has = await c.eval(pick + ' !== null'); }
      if (!has) { await key(c, 'Escape'); await shot(c, job.shot); return out({ ok: false, step: 'attach', header, err: 'attach (📎) ka rasta nahi mila' }); }
      const ref = await c.send('Runtime.evaluate', { expression: pick });
      await c.send('DOM.setFileInputFiles', { files: [path.resolve(job.file)], objectId: ref.result.objectId });
      await sleep(3000); if (txt) await c.send('Input.insertText', { text: txt }); await sleep(500); await key(c, 'Enter');
    } else {
      const pre = norm(await c.eval(`(${COMPOSE} || {}).innerText || ''`));
      if (!pre.includes(norm(txt).slice(0, 30))) { await click(c, COMPOSE); await c.send('Input.insertText', { text: txt }); await sleep(400); }
      else await click(c, COMPOSE);
      await key(c, 'Enter');
    }
    // 3) check: a new outgoing message with our text, and its tick
    let after = before; const end = Date.now() + (job.file ? 90000 : 30000);
    const want = norm(txt).slice(0, 40), isNew = a => (a.fresh || []).some(t => !want || norm(t).includes(want)) || (a.id && before.id && a.id !== before.id);
    while (Date.now() < end) { await sleep(1500); after = await c.eval(OUTS); if (isNew(after) && !/msg-time/.test(after.icons)) break; }
    await shot(c, job.shot);
    if (!isNew(after)) { const left = norm(await c.eval(`(${COMPOSE} || {}).innerText || ''`)); return out(left ? { ok: false, step: 'verify', header, err: 'message box mein text pada hai, Enter nahi chala' } : { ok: false, step: 'verify', header, unsure: true, noRetry: true, err: 'bheja hua message dikha nahi: shayad gaya ho, isliye dobara nahi bheja (proof photo / chat dekhein)' }); }
    const tick = /dblcheck-ack|read/.test(after.icons) ? 'read' : /dblcheck/.test(after.icons) ? 'delivered' : /msg-check/.test(after.icons) ? 'sent' : /msg-time/.test(after.icons) ? 'pending' : 'sent?';
    return out({ ok: true, step: 'sent', header, tick });
  } catch (e) { out({ ok: false, step: 'error', err: String(e.message || e).slice(0, 200) }); } finally { c.close(); }
})().catch(e => out({ ok: false, step: 'start', err: /fetch failed|ECONNREFUSED|abort/i.test(String(e.message || e)) ? 'WhatsApp Bot ka Chrome band hai / jawab nahi de raha (app use dobara start karta hai)' : String(e.message || e).slice(0, 200) }));
