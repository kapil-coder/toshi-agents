#!/usr/bin/env node
// Toshi Bot WhatsApp command v1.0 (20-12-2026) — the ONLY way bots send WhatsApp messages (v3.12).
//   node scripts/wa.js send "<contact name | number>" "<text>" [--file <png|jpg|pdf|html>] [--ttl <minutes>]
//   node scripts/wa.js wait <id>        waits up to 3 min for the result (sent / failed)
//   node scripts/wa.js status [<id>]    queue + WhatsApp ready state
//   node scripts/wa.js contacts         names in the contact book (numbers are not printed)
// The app queues it and a fixed program sends it (no clicking). Contacts: icloud/<WhatsApp Bot folder>/contacts.json
'use strict';
const http = require('http'), path = require('path');
const port = Number(process.env.TOSHI_PORT || 3737);
const a = process.argv.slice(2), cmd = a[0];
const opt = k => { const i = a.indexOf('--' + k); if (i < 0) return ''; const v = a[i + 1] || ''; a.splice(i, 2); return v; };
const call = body => new Promise(res => {
  const r = http.request({ host: '127.0.0.1', port, path: '/api/wa', method: 'POST', headers: { 'Content-Type': 'application/json' } }, x => { let d = ''; x.on('data', c => d += c); x.on('end', () => { try { res(JSON.parse(d)); } catch { res({ error: 'Unexpected reply: ' + d.slice(0, 200) }); } }); });
  r.on('error', e => res({ error: 'Toshi Bot app is not running (' + e.message + ')' })); r.end(JSON.stringify(body));
});
const fail = m => { console.log('Not sent: ' + m); process.exit(1); };
(async () => {
  if (cmd === 'send') {
    const file = opt('file'), ttl = Number(opt('ttl')) || 0, [, to, ...rest] = a, text = rest.join(' ');
    if (!to || (!text.trim() && !file)) fail('usage: node scripts/wa.js send "<contact>" "<text>" [--file path]');
    const r = await call({ action: 'send', from: process.env.TOSHI_AGENT || 'mr-c', key: process.env.TOSHI_WA_KEY || '', to, text, file: file ? path.resolve(file) : '', ttl });
    if (r.error) fail(r.error);
    console.log('Queued ' + r.id + ' → ' + r.name + ' (' + r.route + '). Now run: node scripts/wa.js wait ' + r.id);
  } else if (cmd === 'wait') {
    const end = Date.now() + 180e3; let r = {};
    while (Date.now() < end) { r = await call({ action: 'status', id: a[1] }); if (r.error) fail(r.error); if (!['queued', 'sending'].includes(r.status)) break; await new Promise(z => setTimeout(z, 4000)); }
    console.log(r.status === 'sent' ? '✅ Sent to ' + r.name + (r.tick ? ' (' + r.tick + ')' : '') + (r.shot ? ' · proof: ' + r.shot : '')
      : r.status === 'failed' || r.status === 'expired' ? '🔴 ' + r.status + ': ' + (r.err || '') + ' (Kapil gets a push; do not retry through the browser)'
      : '⏳ still ' + r.status + (r.err ? ' (last try: ' + r.err + ')' : '') + ' — the app keeps trying; report "queued" to Kapil');
    process.exit(r.status === 'sent' ? 0 : 1);
  } else if (cmd === 'status' || cmd === 'contacts') {
    const r = await call({ action: cmd, id: a[1] }); console.log(JSON.stringify(r, null, 1));
  } else fail('commands: send | wait | status | contacts');
})();
