#!/usr/bin/env node
// Toshi Bot browser tab tidy v1.1 (18-12-2026). v1.1: WhatsApp bot whose Chrome restarted (only about:blank) gets
// web.whatsapp.com opened again before the tool connects (login stays in the profile), so it is not mistaken for 'logged out'.
// Called by browser-mcp.sh before the browser tool connects.
// Why: the browser tool (Playwright) attaches to EVERY open tab. Old tabs pile up over days, and two
// WhatsApp Web tabs block each other ("WhatsApp is open in another window") -> the connect hangs > 30 s.
// Own-browser bots (WhatsApp Bot etc.): close blank tabs, keep ONE WhatsApp tab, keep max 4 other tabs.
// Shared browser (many bots at once): only extra blank tabs are closed (other bots may be using the rest).
// Output goes to stderr / the log only (stdout belongs to the browser tool).
'use strict';
const [port, mode, prof] = [Number(process.argv[2]), process.argv[3] || 'shared', process.argv[4] || ''];
const fs = require('fs'), path = require('path'), MARK = prof ? path.join(prof, '.toshi-wa') : '';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = m => process.stderr.write('[browser-tabs] ' + m + '\n');
const get = (p, ms = 4000) => fetch('http://127.0.0.1:' + port + p, { signal: AbortSignal.timeout(ms) });
(async () => {
  if (!port) return;
  let list;
  try { list = await (await get('/json/list')).json(); } catch (e) { log('no answer from Chrome: ' + e.message); return; }
  let pages = list.filter(t => t.type === 'page');
  if (mode === 'own' && prof) {
    const hasWa = pages.some(t => /^https:\/\/web\.whatsapp\.com/.test(t.url));
    if (hasWa) { try { fs.writeFileSync(MARK, '1'); } catch {} }
    else if (/whatsapp|diwali/i.test(path.basename(prof)) || fs.existsSync(MARK)) { // WhatsApp bot, tab lost after a Chrome restart: open it again
      try { const r = await fetch('http://127.0.0.1:' + port + '/json/new?https://web.whatsapp.com/', { method: 'PUT', signal: AbortSignal.timeout(5000) }); log('WhatsApp tab was missing: opened web.whatsapp.com (' + r.status + ')'); } catch (e) { log('could not open WhatsApp tab: ' + e.message); }
      await sleep(6000); // let WhatsApp start loading before the tool attaches
      try { pages = (await (await get('/json/list')).json()).filter(t => t.type === 'page'); } catch {}
    }
  }
  const blank = pages.filter(t => /^(about:blank|chrome:\/\/newtab)/.test(t.url));
  const wa = pages.filter(t => /^https:\/\/web\.whatsapp\.com/.test(t.url));
  const other = pages.filter(t => !blank.includes(t) && !wa.includes(t));
  const close = [];
  if (pages.length > 1) close.push(...blank.slice(pages.length === blank.length ? 1 : 0)); // keep one tab open at least
  if (mode === 'own') {
    close.push(...wa.slice(1));                 // /json/list is newest first: keep the newest WhatsApp tab
    close.push(...other.slice(4));              // keep the 4 newest other tabs
  }
  for (const t of close) { try { await get('/json/close/' + t.id, 3000); } catch {} }
  log('tabs: ' + pages.length + ' (WhatsApp ' + wa.length + ', blank ' + blank.length + ', other ' + other.length + ') closed ' + close.length + ' [' + mode + ']');
})().catch(e => log(e.message));
