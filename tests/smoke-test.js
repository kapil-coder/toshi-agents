// Toshi Bot smoke test v1.0 (10-11-2026). Run before EVERY push:  node tests/smoke-test.js
// Starts the app on a copy with fake data + fake Claude, opens it in a real browser and checks the key screens.
'use strict';
const { spawn, execSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'toshi-smoke-'));
execSync(`cp -a "${ROOT}/." "${tmp}/"`); fs.rmSync(path.join(tmp, '.git'), { recursive: true, force: true });
// v1.9 rev B: on the Mac, icloud/ is a LINK to the real iCloud data. Never let the test touch it.
try { if (fs.lstatSync(path.join(tmp, 'icloud')).isSymbolicLink()) fs.unlinkSync(path.join(tmp, 'icloud')); else fs.rmSync(path.join(tmp, 'icloud'), { recursive: true, force: true }); } catch {}
fs.mkdirSync(path.join(tmp, 'icloud'), { recursive: true });
fs.writeFileSync(path.join(tmp, '.claude', 'agents', 'en-50129.md'), '---\nname: en-50129\ndescription: EN 50129 papers\nmodel: inherit\n---\nOLD instructions v1\n'); // v3.10 rev L
fs.writeFileSync(path.join(tmp, '.claude', 'agents', 'suzuki-bot.md'), '---\nname: suzuki-bot\ndescription:\nmodel: inherit\n---\nYou are **Suzuki Bot** for plant quotes.\n'); // v3.8 rev L: broken agent file
if (!fs.realpathSync(path.join(tmp, 'icloud')).startsWith(fs.realpathSync(tmp))) { console.error('STOP: test data folder is not private. Not running.'); process.exit(2); }
// two disabled-by-time schedules for one bot (times far from now never fire: the test runs < 2 min) -> one compact panel line
fs.mkdirSync(path.join(tmp, 'icloud', 'linkedin-desk', 'work'), { recursive: true });
fs.writeFileSync(path.join(tmp, 'icloud', 'linkedin-desk', 'work', 'mock.html'), '<h1>Before After Mock</h1>');
fs.writeFileSync(path.join(tmp, 'icloud', 'linkedin-desk', 'work', 'report.md'), '# Report\n**ok**');
fs.mkdirSync(path.join(tmp, 'icloud', 'shared', 'work'), { recursive: true });
fs.mkdirSync(path.join(tmp, 'Documents', 'EN50129 work', 'deep', 'er'), { recursive: true }); fs.writeFileSync(path.join(tmp, 'Documents', 'EN50129 work', 'deep', 'er', 'C-009_Annex_vB.xlsx'), 'x');
fs.mkdirSync(path.join(tmp, 'icloud', 'ISA - Jodova', 'ISA Submission 01-12-2026'), { recursive: true }); fs.writeFileSync(path.join(tmp, 'icloud', 'ISA - Jodova', 'ISA Submission 01-12-2026', 'TRAC-PSD-RAMS-002_vE.pdf'), '%PDF-1.4 test');
{ // v3.8 rev C: a small real .xlsx (shared string, number, date cell) built with a tiny stored-zip writer
  const zlib = require('zlib'), ents = [];
  const add = (name, txt) => ents.push({ name, data: Buffer.from(txt) });
  add('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>');
  add('xl/workbook.xml', '<workbook xmlns:r="r"><sheets><sheet name="Deals" sheetId="1" r:id="rId1"/></sheets></workbook>');
  add('xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>');
  add('xl/sharedStrings.xml', '<sst><si><t>Rivanshi Hospitality</t></si><si><r><t>Bina</t></r><r><t> team</t></r></si></sst>');
  add('xl/styles.xml', '<styleSheet><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>');
  add('xl/worksheets/sheet1.xml', '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1"><v>15000</v></c><c r="C1" s="1"><v>46356</v></c></row><row r="2"><c r="A2" t="s"><v>1</v></c></row></sheetData></worksheet>');
  const parts = [], cd = []; let off = 0;
  for (const e of ents) { const n = Buffer.from(e.name), crc = zlib.crc32(e.data);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(e.data.length, 18); lh.writeUInt32LE(e.data.length, 22); lh.writeUInt16LE(n.length, 26);
    parts.push(lh, n, e.data);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(e.data.length, 20); ch.writeUInt32LE(e.data.length, 24); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(off, 42);
    cd.push(ch, n); off += 30 + n.length + e.data.length; }
  const cdb = Buffer.concat(cd), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(ents.length, 8); end.writeUInt16LE(ents.length, 10); end.writeUInt32LE(cdb.length, 12); end.writeUInt32LE(off, 16);
  fs.writeFileSync(path.join(tmp, 'icloud', 'linkedin-desk', 'work', 'deals.xlsx'), Buffer.concat([...parts, cdb, end]));
  { // v3.10 rev P: a tiny real .pptx (one slide: title + text box) for the built-in PowerPoint preview
    const zlib = require('zlib'), pe = [], pz = (n, t) => pe.push({ name: n, data: Buffer.from(t) });
    pz('[Content_Types].xml', '<?xml version="1.0"?><Types/>');
    pz('ppt/presentation.xml', '<p:presentation xmlns:p="p" xmlns:r="r"><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>');
    pz('ppt/_rels/presentation.xml.rels', '<Relationships><Relationship Id="rId2" Target="slides/slide1.xml"/></Relationships>');
    pz('ppt/slides/slide1.xml', '<p:sld><p:cSld><p:spTree><p:sp><p:nvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="100" y="100"/><a:ext cx="9000000" cy="1000000"/></a:xfrm></p:spPr><p:txBody><a:bodyPr/><a:p><a:r><a:t>E6 vs Nergeco Labo5</a:t></a:r></a:p></p:txBody></p:sp>' +
      '<p:sp><p:spPr><a:xfrm><a:off x="100" y="2000000"/><a:ext cx="5000000" cy="1000000"/></a:xfrm></p:spPr><p:txBody><a:bodyPr/><a:p><a:r><a:rPr sz="2800" b="1"><a:solidFill><a:srgbClr val="C01010"/></a:solidFill></a:rPr><a:t>Opening speed 2.0 m/s</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>');
    const parts = [], cd = []; let off = 0;
    for (const e of pe) { const n = Buffer.from(e.name), crc = zlib.crc32(e.data);
      const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(e.data.length, 18); lh.writeUInt32LE(e.data.length, 22); lh.writeUInt16LE(n.length, 26);
      parts.push(lh, n, e.data);
      const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(e.data.length, 20); ch.writeUInt32LE(e.data.length, 24); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(off, 42);
      cd.push(ch, n); off += 30 + n.length + e.data.length; }
    const cdb = Buffer.concat(cd), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(pe.length, 8); end.writeUInt16LE(pe.length, 10); end.writeUInt32LE(cdb.length, 12); end.writeUInt32LE(off, 16);
    fs.writeFileSync(path.join(tmp, 'icloud', 'linkedin-desk', 'work', 'E6_vs_Nergeco.pptx'), Buffer.concat([...parts, cdb, end]));
  }
} fs.writeFileSync(path.join(tmp, 'icloud', 'shared', 'work', 'secret.txt'), 'owner only');
fs.writeFileSync(path.join(tmp, 'icloud', 'schedules.json'), JSON.stringify([{ id: 's1', agent: 'linkedin-desk', task: 't', times: ['09:00'], days: [7], enabled: true }, { id: 's2', agent: 'linkedin-desk', task: 't', times: ['10:00', '09:00'], days: [7], enabled: true }]));
// v3.5 Mac was off for 2 h: one missed schedule runs late, one with "Late chalao" OFF is skipped
const istMin = (() => { const d = new Date(Date.now() + 5.5 * 3600e3); return d.getUTCHours() * 60 + d.getUTCMinutes(); })();
const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const lateTest = istMin > 75;
if (lateTest) {
  fs.writeFileSync(path.join(tmp, 'icloud', 'heartbeat.json'), JSON.stringify({ alive: Date.now() - 2 * 3600e3, spans: [] }));
}
const fixture = { ntfyTopic: 'toshi-smoke123', notify: true, autoSend: true, dailyAlertRuns: 60,
  team: { enabled: true, group: 'Toshi Bot Team', trigger: '@Toshi', members: 'Manoj, 9315950722\nBobby, 9315950739', topics: 'Order status', interval: 120, model: 'sonnet',
    refreshOn: true, refreshTimes: '08:00', refreshAgent: 'mr-c', sources: 'Zoho', lastRefresh: 'x' } };
fs.writeFileSync(path.join(tmp, 'icloud', 'app-settings.json'), JSON.stringify(fixture));
{ // v2.4 weekly usage fixture (now, IST)
  const st = new Date().toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', '');
  const d = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  const row = (agent, kind, tok) => JSON.stringify({ d, t: st, agent, kind, usd: 0, turns: 1, ms: 1, inTok: tok, outTok: 0 });
  fs.writeFileSync(path.join(tmp, 'icloud', 'usage.jsonl'), [row('mr-c', 'chat', 600), row('linkedin-desk', 'schedule', 200), row('linkedin-desk', 'handoff', 100), row('mr-c', 'team', 100)].join('\n') + '\n');
}
const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'toshi-bin-')); fs.copyFileSync(path.join(ROOT, 'tests', 'fake-claude.sh'), path.join(bin, 'claude')); fs.chmodSync(path.join(bin, 'claude'), 0o755);
const PORT = 3990 + Math.floor(Math.random() * 9);
// v3.12 rev A: fake WhatsApp Web (moves every frame like the real one: clicks on elements would time out) + contact book
const WAP = 4200 + Math.floor(Math.random() * 50), WACDP = 9600 + Math.floor(Math.random() * 50);
const FAKE_WA = `<!doctype html><body><div id=side><div contenteditable=true id=srch aria-label="Search"></div></div><div id=main><header><span dir=auto id=hd></span></header><div id=msgs><div class=message-out><span>old 1</span></div><div class=message-out><span>old 2</span></div><div class=message-out><span>old 3</span></div></div><footer><div contenteditable=true id=c></div></footer></div>
<script>const u=new URL(location.href),ph=u.searchParams.get('phone'),main=document.getElementById('main');hd.textContent=ph==='919876543210'?'Mummy':'';const t=u.searchParams.get('text');if(t)c.textContent=t;
if(!ph)main.remove();srch.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();document.body.append(main);hd.textContent=srch.textContent;}});
c.addEventListener('keydown',e=>{if(e.key==='Enter'&&c.textContent){e.preventDefault();const d=document.createElement('div');d.className='message-out';d.innerHTML='<span>'+c.textContent+'</span><span data-icon="msg-check"></span>';msgs.append(d);msgs.firstElementChild.remove();c.textContent='';}});
setInterval(()=>{document.body.style.paddingLeft=(Date.now()%2)+'px'},16)</script>`;
const waSrv = require('http').createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(FAKE_WA); }).listen(WAP);
// v3.13 rev A: Kapil's WhatsApp Bot had the id diwali-bot: the app renames it to whatsapp-bot on start (folders, chat, schedules, settings)
fs.mkdirSync(path.join(tmp, 'icloud', 'diwali-bot', 'work'), { recursive: true }); fs.writeFileSync(path.join(tmp, 'icloud', 'diwali-bot', 'contacts.json'), JSON.stringify({ Mummy: '98765 43210', Family: 'group', 'Guddi Didi': '' }));
fs.writeFileSync(path.join(tmp, 'icloud', 'wa-queue.json'), JSON.stringify([{ id: 'wastuck1', name: 'Dana', phone: '919000000000', text: 'stuck test', status: 'sending', tries: 1, ts: Date.now() - 600e3, from: 'mr-c' }])); // v3.14 rev B
fs.mkdirSync(path.join(tmp, 'icloud', 'whatsapp-bot'), { recursive: true }); fs.writeFileSync(path.join(tmp, 'icloud', 'whatsapp-bot', 'contacts.json'), '{}');
fs.writeFileSync(path.join(tmp, '.claude', 'agents', 'diwali-bot.md'), '---\nname: diwali-bot\ndescription: WhatsApp Web bot\nmodel: inherit\n---\nYou send WhatsApp messages.\n');
fs.mkdirSync(path.join(tmp, 'icloud', 'chats'), { recursive: true }); fs.writeFileSync(path.join(tmp, 'icloud', 'chats', 'diwali-bot.json'), JSON.stringify({ messages: [{ role: 'user', text: 'Mummy ko ram ram' }] }));
{ const sf = path.join(tmp, 'icloud', 'schedules.json'), sc = JSON.parse(fs.readFileSync(sf, 'utf8')); sc.push({ id: 'swa', agent: 'diwali-bot', task: 'Mummy ko good morning (icloud/diwali-bot/contacts.json)', times: ['07:00'], days: [], enabled: false }); fs.writeFileSync(sf, JSON.stringify(sc));
  const af = path.join(tmp, 'icloud', 'app-settings.json'), st = JSON.parse(fs.readFileSync(af, 'utf8')); st.names = { ...(st.names || {}), 'diwali-bot': 'WhatsApp Bot' }; fs.writeFileSync(af, JSON.stringify(st)); }
const srv = spawn('node', ['chat-app/server.js'], { cwd: tmp, env: { ...process.env, PORT: String(PORT), PATH: bin + ':' + process.env.PATH, HOME: tmp, TOSHI_WATCH_MS: '2000', TOSHI_UPTIME_MS: '2000', TOSHI_RETRY_MS: '1000', TOSHI_BROWSER_RETRY_MS: '1000', TOSHI_WA_PORT: String(WACDP), TOSHI_WA_BASE: 'http://127.0.0.1:' + WAP, TOSHI_WA_TICK_MS: '500', TOSHI_RESUME_MS: '1500', TOSHI_TEST_LOGIN: 'kapil@test.in', TOSHI_NET_PROBE: 'http://127.0.0.1:' + PORT + '/manifest.json', TOSHI_GLOOK_MS: '1', TOSHI_DEPLOY_CHECK_MS: '300' } });
let srvErr = ''; srv.stderr.on('data', d => srvErr += d);
const fails = []; const check = (ok, what) => { console.log((ok ? '  ✓ ' : '  ✗ ') + what); if (!ok) fails.push(what); };
{ // v3.8 rev D: the Update app safety check of OLD versions reads the FIRST <script> only: it must be the main page script
  const html = fs.readFileSync(path.join(ROOT, 'chat-app', 'public', 'index.html'), 'utf8'), js = (html.match(/<script>([\s\S]*?)<\/script>/) || [])[1] || '';
  const defined = new Set([...js.matchAll(/(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g)].map(m => m[1] || m[2]));
  const miss = ['loadAgents', 'loadChat', 'loadSettings', 'loadTeam', 'loadUsage', 'loadSched', 'send'].concat([...js.matchAll(/\b((?:load|open|close)[A-Z]\w*)\s*\(/g)].map(m => m[1])).filter(f => !defined.has(f));
  check(!miss.length, 'Update safety check (old + new app) passes' + (miss.length ? ': missing ' + miss[0] : ''));
}
(async () => {
  await new Promise(r => setTimeout(r, 1500));
  const { chromium } = require('playwright');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  try {
    await p.goto(`http://localhost:${PORT}`); await p.waitForTimeout(1000);
    check((await p.locator('#side .agent').count()) >= 3, 'Sidebar shows agents');
    { const dd = await p.evaluate(() => fetch('/api/agents').then(r => r.json()).then(l => l.find(a => a.id === 'drawing-desk')));
      const raw = fs.readFileSync(path.join(ROOT, '.claude', 'agents', 'drawing-desk.md'), 'utf8'), now = fs.readFileSync(path.join(tmp, '.claude', 'agents', 'drawing-desk.md'), 'utf8');
      check(dd && /Drawing Desk/.test(dd.name + dd.description) && raw === now && fs.existsSync(path.join(ROOT, 'scripts', 'drawing', 'sliding_gate.py')) && fs.existsSync(path.join(ROOT, 'scripts', 'drawing', 'compare_pdf.py')), 'v3.11 Drawing Desk bot ships with the app (valid agent file, gate generator + revision compare scripts)'); }
    { const ag = await p.evaluate(() => fetch('/api/agents').then(r => r.json()).then(l => l.find(a => a.id === 'suzuki-bot')));
      const ft = fs.readFileSync(path.join(tmp, '.claude', 'agents', 'suzuki-bot.md'), 'utf8');
      check(ag && /Suzuki Bot/.test(ag.description) && /^description: "Suzuki Bot/m.test(ft) && /^model: inherit$/m.test(ft), 'Broken bot file (empty description) repaired automatically'); }
    // v1.7 search + pin
    await p.fill('#agentQ', 'linkedin'); await p.waitForTimeout(200);
    const vis = await p.locator('#side .agent[data-id]:visible').count();
    check(vis === 1 && (await p.locator('#side mark').count()) > 0, 'Agent search filters + highlights');
    await p.fill('#agentQ', 'zzzz'); await p.waitForTimeout(150); check(await p.isVisible('#side .nores'), 'Agent search: no result note');
    await p.fill('#agentQ', ''); await p.waitForTimeout(150);
    await p.click('#side .agent[data-id="linkedin-desk"]'); await p.waitForTimeout(800); await p.click('#pinBtn'); await p.waitForTimeout(900);
    check((await p.getAttribute('#side .agent[data-id]:nth-of-type(1)', 'data-id')) === 'mr-c' && (await p.locator('#side .agent[data-id]').nth(1).getAttribute('data-id')) === 'linkedin-desk' && (await p.textContent('#pinBtn')).includes('Pinned'), 'Pin moves bot to top (under Mr. C)');
    await p.click('#pinBtn'); await p.waitForTimeout(700);
    await p.click('#side .agent[data-id="mr-c"]'); await p.waitForTimeout(800);
    check((await p.textContent('#micLang')) === 'EN', 'Mic default is EN');
    // v1.8 groups
    check((await p.textContent('#side')).includes('Software Bots'), 'Default group Software Bots shows');
    await p.evaluate(() => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'agentGroup', id: 'linkedin-desk', gid: 'grp-software-bots' }) }));
    await p.evaluate(() => loadAgents()); await p.waitForTimeout(600);
    check(await p.isHidden('#side .agent[data-id="linkedin-desk"]'), 'Bot inside a closed group is hidden');
    await p.click('#side .agent[data-grp="grp-software-bots"]'); await p.waitForTimeout(900);
    check(await p.isVisible('#side .agent[data-id="linkedin-desk"]') && (await p.textContent('#hname')) === 'Software Bots', 'Group opens + group chat selected');
    await p.fill('#inp', 'group hello'); await p.click('#sendBtn'); await p.waitForTimeout(1800);
    check((await p.textContent('#msgs')).includes('Smoke test reply: group hello'), 'Group chat send + reply works');
    await p.click('#side .agent[data-grp] .caret'); await p.waitForTimeout(300);
    check(await p.isHidden('#side .agent[data-id="linkedin-desk"]'), 'Group closes with caret');
    await p.click('#side .agent[data-id="mr-c"]'); await p.waitForTimeout(800);
    check(/v\d/.test(await p.textContent('#title')), 'Title shows version');
    await p.fill('#inp', 'hello'); await p.click('#sendBtn'); await p.waitForTimeout(1500);
    check((await p.textContent('#msgs')).includes('Smoke test reply'), 'Chat send + reply works');
    check((await p.locator('#schedPanel .sched').count()) === 1 && (await p.textContent('#schedPanel')).includes('09:00 10:00'), 'Scheduled panel: one compact line per bot');
    // v2.3 rev B: a fake saved session ("t1") is dropped before the run (fixes LinkedIn Bot 13-11 error)
    await p.evaluate(() => fetch('/api/chat?agent=mr-c').then(r => r.json()));
    require('fs').writeFileSync(require('path').join(tmp, 'icloud', 'chats', 'investor-desk.json'), JSON.stringify({ sessionId: 't1', messages: [] }));
    const r1 = await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'investor-desk', message: 'resumecheck' }) }).then(r => r.text()));
    check(r1.includes('Smoke test reply') && !r1.includes('requires a valid session'), 'Bad saved session "t1" is dropped, run works');
    // v3.2 📌 pinned rules go with every message (start + end)
    await p.evaluate(() => fetch('/api/rules', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'mr-c', add: 'Header: Montserrat 10 pt' }) }));
    await p.fill('#inp', 'rulestest'); await p.click('#sendBtn'); await p.waitForTimeout(1500);
    check((await p.textContent('#msgs')).includes('rules seen yes'), '📌 pinned rules sent at start and end of the message');
    check((await p.locator('#msgs .m.me .pinrule').count()) >= 1, '📌 pin button on my messages');
    const gr = await p.evaluate(() => fetch('/api/rules?agent=linkedin-desk', { headers: { 'x-test-login': 'ritvik@test.in' } }).then(r => r.status));
    await p.evaluate(() => fetch('/api/rules', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'mr-c', text: '' }) }));
    // v2.0 memory
    await p.fill('#inp', 'yaadtest'); await p.click('#sendBtn'); await p.waitForTimeout(1500);
    const mt = await p.textContent('#msgs');
    check(mt.includes('🧠 Saved to') && mt.includes('shared memory (all bots): Saurabh') && !mt.includes('MEMORY+'), 'Memory: yaad rakho saves (own + shared)');
    await p.fill('#inp', 'memcheck'); await p.click('#sendBtn'); await p.waitForTimeout(1500);
    check((await p.textContent('#msgs')).includes('memory seen yes'), 'Memory: next run gets the memory');
    await p.fill('#inp', 'failtest'); await p.click('#sendBtn'); await p.waitForTimeout(1500); await p.evaluate(() => loadChat()); await p.waitForTimeout(500);
    check((await p.locator('#msgs .redo').count()) >= 1, 'Failed run shows ↻ Dobara chalao');
    // v2.5 voice: speechSynthesis stub records what is spoken
    await p.evaluate(() => { window.__spoken = []; speechSynthesis.speak = u => window.__spoken.push(u.text); speechSynthesis.cancel = () => {}; });
    check(await p.isHidden('#vbar'), 'v3.8: voice row hidden until asked'); await p.click('#voiceBtn'); await p.waitForTimeout(150);
    check(await p.isVisible('#vbar'), 'Voice bar shows (🔊 Voice button)');
    const lb = p.locator('#msgs .m.bot').last(); await lb.locator('.acts button.spk').click(); await p.waitForTimeout(200);
    check(await p.evaluate(() => window.__spoken.join(' ').length > 0 && !/\*\*|https?:/.test(window.__spoken.join(' '))), '🔊 Suno speaks clean text');
    await p.click('#vAuto'); await p.evaluate(() => { window.__spoken = []; });
    await p.fill('#inp', 'voicetest'); await p.click('#sendBtn'); await p.waitForTimeout(1500);
    check(await p.evaluate(() => window.__spoken.join(' ').includes('voicetest')), 'Auto voice speaks the new reply');
    await p.click('#vAuto');
    // v2.7 bot-made schedule: card in chat + side panel + edit + delete
    await p.fill('#inp', 'schedtest'); await p.click('#sendBtn'); await p.waitForTimeout(1800);
    const sc = await p.evaluate(() => fetch('/api/schedules').then(r => r.json()).then(l => l.find(x => x.byBot && x.agent === 'mr-c')));
    check(sc && sc.times.join() === '09:30,10:10' && sc.days.join() === '1,2,3,4,5,6', 'Bot schedule saved (09:30, 10:10, Mon-Sat)');
    await p.waitForTimeout(500);
    check((await p.locator('#msgs .scard .sbtns button').count()) === 4 && !(await p.textContent('#msgs')).includes('[s:'), 'Schedule card with Edit / Pause / Delete / Run');
    check((await p.textContent('#botSched')).includes('09:30 10:10'), 'Side panel shows this bot\'s schedule');
    await p.evaluate(id => fetch('/api/schedules', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'update', id, times: '09:45', task: 'edited', days: [1] }) }), sc.id);
    const sc2 = await p.evaluate(id => fetch('/api/schedules').then(r => r.json()).then(l => l.find(x => x.id === id)), sc.id);
    check(sc2.times.join() === '09:45' && sc2.task === 'edited', 'Schedule edit works');
    await p.evaluate(id => fetch('/api/schedules', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'delete', id }) }), sc.id);
    // v2.7 rev C: remove an attached file before sending
    await p.evaluate(() => { attached = [{ name: 'a.xlsx', path: 'x/a.xlsx' }, { name: 'b.xlsm', path: 'x/b.xlsm' }]; showFiles(); });
    await p.locator('#files .file .fx').first().click(); await p.waitForTimeout(100);
    check((await p.locator('#files .file').count()) === 1 && (await p.textContent('#files')).includes('b.xlsm'), 'Attachment ✕ removes one file');
    await p.evaluate(() => { attached = []; showFiles(); });
    // v2.1 actions
    await p.fill('#inp', 'codetest'); await p.click('#sendBtn'); await p.waitForTimeout(1500);
    const lastBot = p.locator('#msgs .m.bot').last();
    check((await lastBot.locator('pre.cb .cbcopy').count()) === 1 && (await lastBot.locator('.acts button').count()) >= 4, 'Reply has 📋 Copy (box + whole), 👍 👎, Retry');
    await p.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    await lastBot.locator('pre.cb .cbcopy').click(); await p.waitForTimeout(300);
    const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
    check(clip === 'POINT SIX TEXT', 'Box copy gives only the box text');
    await lastBot.locator('.acts button', { hasText: '👎' }).click(); await lastBot.locator('.fb input[type=text]').fill('GST alag nahi dikhaya'); await lastBot.locator('.fb button').click(); await p.waitForTimeout(600);
    check((await lastBot.textContent()).includes('Lesson saved to memory'), '👎 with reason saves a lesson to memory');
    await p.evaluate(() => loadChat()); await p.waitForTimeout(500);
    check(await p.locator('#msgs .m.bot').last().locator('.acts button.on').count() === 1, 'Vote stays after reload');
    await p.fill('#inp', 'sessiontest'); await p.click('#sendBtn'); await p.waitForTimeout(2000);
    check((await p.textContent('#msgs')).includes('Smoke test reply:') && (await p.textContent('#msgs')).includes('sessiontest') && !(await p.textContent('#msgs')).includes('No conversation found'), 'Lost session: fresh session + retry works');
    await p.fill('#inp', 'failtest'); await p.click('#sendBtn'); await p.waitForTimeout(1500); await p.evaluate(() => loadChat()); await p.waitForTimeout(500);
    check((await p.textContent('#msgs')).includes('Could not run (code 1). Reason: Claude usage limit reached'), 'Failed run leaves a visible reason in chat');
    // v2.2 bot-to-bot badge (Mr. C hands work to LinkedIn Desk while Kapil is in Mr. C)
    await p.click('#side .agent[data-id="mr-c"]'); await p.waitForTimeout(500);
    await p.evaluate(() => fetch('/api/handoff', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ from: 'mr-c', to: 'linkedin-desk', msg: 'Kapil\'s request (via Mr. C): check Haldiram lead', hop: 0 }) }));
    await p.waitForTimeout(2500); await p.evaluate(() => loadAgentsQuiet()); await p.waitForTimeout(600);
    const li = p.locator('#side .agent[data-id="linkedin-desk"]');
    check((await li.locator('.bbadge').count()) === 1 && (await li.textContent()).includes('📨 From Mr. C: check Haldiram lead') && (await li.locator('.udot').count()) === 1, 'Handoff shows 🤖 badge + "From" preview + blue dot');
    await p.evaluate(() => selectChat('linkedin-desk')); await p.waitForTimeout(800); await p.evaluate(() => selectChat('mr-c')); await p.waitForTimeout(800);
    check((await p.locator('#side .agent[data-id="linkedin-desk"] .bbadge').count()) === 0, 'Badge goes after opening the bot');
    // v2.3 watch mode: 'nothing new' leaves no trace
    const before = await p.evaluate(() => fetch('/api/chat?agent=investor-desk').then(r => r.json()).then(d => d.messages.length));
    await p.evaluate(() => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'watch', id: 'investor-desk', cfg: { on: true, every: 10, from: '00:00', to: '23:59', days: [0,1,2,3,4,5,6], gmail: true, summary: '' } }) }));
    await p.waitForTimeout(6000);
    const wst = await p.evaluate(() => fetch('/api/settings').then(r => r.json()).then(s => s.watch['investor-desk']));
    const after = await p.evaluate(() => fetch('/api/chat?agent=investor-desk').then(r => r.json()).then(d => d.messages.length));
    check(wst.lastRun > 0 && after === before, 'Watch mode ran; NO_NEW left no trace in chat');
    await p.evaluate(() => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'watch', id: 'investor-desk', cfg: { on: false } }) }));
    // v2.6 Mac screen control: request goes with mac:true (on Linux test machine it answers 'Mac mini only')
    const mr = await p.evaluate(() => fetch('/api/control', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'mr-c', mac: true, type: 'click', x: .5, y: .5 }) }).then(r => r.json()));
    check(/Mac mini only/.test(mr.error || ''), 'Mac screen control routes to Mac control');
    // v2.8 guest access (test header stands in for the Tailscale login)
    const H = l => ({ 'Content-Type': 'application/json', 'x-test-login': l });
    await p.evaluate(() => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'guestAdd', name: 'Ritvik', login: 'ritvik@test.in', bots: ['linkedin-desk'], until: '2099-12-31' }) }));
    const gA = await p.evaluate(h => fetch('/api/agents', { headers: h }).then(r => r.json()), H('ritvik@test.in'));
    check(gA.length === 1 && gA[0].id === 'linkedin-desk', 'Guest sees only their bot');
    { // v3.15 rev C: one guest, more login emails
      const st0 = await p.evaluate(() => fetch('/api/settings').then(r => r.json())), gid0 = (st0.guests || []).find(g => g.name === 'Ritvik').id;
      const sl = await p.evaluate(id => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'guestLogins', id, logins: 'Ritvik@Client.co, bad' }) }).then(r => r.status), gid0);
      await p.evaluate(id => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'guestLogins', id, logins: 'Ritvik@Client.co' }) }), gid0);
      const g2a = await p.evaluate(h => fetch('/api/agents', { headers: h }).then(r => r.json()), H('ritvik@client.co')), who2 = await p.evaluate(h => fetch('/api/whoami', { headers: h }).then(r => r.json()), H('ritvik@client.co'));
      check(sl === 400 && g2a.length === 1 && g2a[0].id === 'linkedin-desk' && who2.role === 'guest' && who2.name === 'Ritvik', '✉️ Guest with 2 emails: second email = same guest, same bot only; bad email refused (v3.15 rev C)'); }
    { const P2 = b => p.evaluate(b => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.status), b);
      const gid = (await p.evaluate(() => fetch('/api/settings').then(r => r.json()))).guests.find(g => g.name === 'Ritvik').id;
      const s1 = await P2({ action: 'guestUntil', id: gid, until: '2001-01-01' }), s2 = await P2({ action: 'guestUntil', id: gid, until: '31/12' }), s3 = await P2({ action: 'guestUntil', id: gid, until: '2099-06-30' });
      const g3 = (await p.evaluate(() => fetch('/api/settings').then(r => r.json()))).guests.find(g => g.name === 'Ritvik');
      check(s1 === 400 && s2 === 400 && s3 === 200 && g3.until === '2099-06-30' && (g3.logins || []).includes('ritvik@client.co') && g3.bots.join() === 'linkedin-desk', '📅 Guest end date changed, all other settings kept; past / bad date refused (v3.17 rev B)');
      await P2({ action: 'guestUntil', id: gid, until: '2099-12-31' }); }
    { await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'drawing-desk', message: 'chrometest' }) }).then(r => r.text()));
      const ct = await p.evaluate(() => fetch('/api/chat?agent=drawing-desk').then(r => r.json()).then(d => d.messages.filter(m => m.who === 'bot').pop().text));
      check(ct === 'chrome off', 'Bot runs never use Kapil\'s own Chrome (--no-chrome, v3.16 rev B)'); }
    { // v3.17 rev A: 💚 AiSensy connector
      const GH = path.join(ROOT, '.claude', 'hooks', 'guard.sh');
      const gd = (tool, env) => { const o = execSync('bash ' + JSON.stringify(GH), { input: JSON.stringify({ tool_name: tool, tool_input: {} }), env: { ...process.env, TOSHI_ALLOW: '', TOSHI_ALLOW_ONCE: '', TOSHI_AUTOSEND: '', ...env } }).toString(); return (/"permissionDecision":"(\w+)"/.exec(o) || [])[1] || 'none'; };
      const A = 'mcp__aisensy__';
      const gr = [gd(A + 'send_message', { TOSHI_AUTOSEND: '1' }), gd(A + 'send_message', {}), gd(A + 'send_bulk', { TOSHI_AUTOSEND: '1' }), gd(A + 'send_bulk', { TOSHI_ALLOW: A + 'send_bulk' }), gd(A + 'send_bulk', { TOSHI_ALLOW_ONCE: A + 'send_bulk' }), gd(A + 'get_log', {}), gd(A + 'delete_contact', { TOSHI_AUTOSEND: '1' })].join(',');
      const gs = (url, env) => { const o = execSync('bash ' + JSON.stringify(GH), { input: JSON.stringify({ tool_name: 'mcp__playwright__browser_navigate', tool_input: { url } }), env: { ...process.env, TOSHI_NO_WA: '', TOSHI_NO_LI: '', ...env } }).toString(); try { return o.trim() ? JSON.parse(o).hookSpecificOutput.permissionDecision : 'none'; } catch { return 'badjson'; } };
      const sr = [gs('https://web.whatsapp.com/', { TOSHI_NO_WA: '1' }), gs('https://web.whatsapp.com/', {}), gs('https://www.linkedin.com/feed/', { TOSHI_NO_LI: '1' }), gs('https://www.linkedin.com/feed/', {}), gs('https://mail.google.com/', { TOSHI_NO_WA: '1', TOSHI_NO_LI: '1' })].join(',');
      check(sr === 'deny,none,deny,none,none', '🔒 WhatsApp Web only for the WhatsApp Bot, LinkedIn only for the LinkedIn bot; other sites fine (v3.17 rev C)');
      check(gr === 'allow,ask,ask,ask,allow,allow,deny', '💚 AiSensy guard: 1-5 = auto-send, bulk = Haan every time (only this run), log = free, unknown = blocked (v3.17 rev A)');
      const http = require('http'); const hits = [];
      const fake = http.createServer((q, s) => { let d = ''; q.on('data', c => d += c); q.on('end', () => { const j = JSON.parse(d); hits.push(j); s.writeHead(/^91000/.test(j.destination) ? 400 : 200, { 'Content-Type': 'application/json' }); s.end(/^91000/.test(j.destination) ? '{"success":false,"message":"Campaign does not exist"}' : '{"success":"true","submitted_message_id":"m1"}'); }); });
      await new Promise(r => fake.listen(0, r)); const AU = 'http://127.0.0.1:' + fake.address().port + '/campaign/t1/api/v2', AST = path.join(tmp, 'ais-store');
      const mcp = msgs => new Promise(res => { const ch = spawn('node', [path.join(ROOT, 'chat-app', 'aisensy-mcp.js')], { env: { ...process.env, AISENSY_URL: AU, AISENSY_KEY: 'testkey_ABCDEFGHIJKLMNOPQRSTUV', TOSHI_STORE: AST, AISENSY_GAP_MS: '5', TOSHI_AGENT: 'expo-bot' } });
        let out = ''; ch.stdout.on('data', d => { out += d; if (out.trim().split('\n').length >= msgs.length) { ch.kill(); res(out.trim().split('\n').map(l => JSON.parse(l)).sort((a, b) => a.id - b.id)); } }); msgs.forEach((m, i) => ch.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: i + 1, ...m }) + '\n')); setTimeout(() => { ch.kill(); res([]); }, 15000); });
      const rr = await mcp([{ method: 'tools/list' },
        { method: 'tools/call', params: { name: 'send_message', arguments: { campaign_name: 'expo_thank_you', destinations: ['9876543210', '+91 98765 43211', 'bad'], user_name: 'Ravi', template_params: ['{{name}}', 'Expo 2026'], media_url: 'https://example.com/b.pdf', media_filename: 'Brochure.pdf', tags: ['Expo 2026'] } } },
        { method: 'tools/call', params: { name: 'send_message', arguments: { campaign_name: 'x', destinations: ['1', '2', '3', '4', '5', '6'] } } }]);
      const names = rr[0] && rr[0].result.tools.map(x => x.name).sort().join(','), r1 = rr[1] && JSON.parse(rr[1].result.content[0].text), h = hits[0] || {};
      const logTxt = (() => { try { return fs.readFileSync(path.join(AST, 'aisensy-log.jsonl'), 'utf8'); } catch { return ''; } })();
      check(names === 'get_log,get_status,send_bulk,send_message' && r1 && r1.sent === 2 && r1.skipped.length === 1 && hits.length === 2 && h.apiKey === 'testkey_ABCDEFGHIJKLMNOPQRSTUV' && h.campaignName === 'expo_thank_you' && h.destination === '919876543210' && h.userName === 'Ravi' && h.templateParams[0] === 'Ravi' && h.media.filename === 'Brochure.pdf' && h.tags[0] === 'Expo 2026' && rr[2].result.isError && /expo_thank_you/.test(logTxt) && !/testkey/.test(logTxt) && /Prabhu ToshiCrm/.test(r1.next),
        '💚 AiSensy connector: template + name + brochure sent in AiSensy format, +91 added, bad number skipped, max 5, log has no key, CRM note asked (v3.17 rev A)');
      const tOut = await new Promise(res => { let o = ''; const ch = spawn('node', [path.join(ROOT, 'chat-app', 'aisensy-mcp.js'), '--test'], { env: { ...process.env, AISENSY_URL: AU, AISENSY_KEY: 'testkey_ABCDEFGHIJKLMNOPQRSTUV' } }); ch.stdout.on('data', d => o += d); ch.on('close', () => res(o)); }); fake.close(); // async: the fake server lives in this process
      check(/key accepted/.test(tOut) && hits.length === 3 && hits[2].campaignName === '__toshi_key_test_no_send__', '💚 AiSensy Test: checks the key with a campaign that does not exist (nothing sent)');
      await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'drawing-desk', message: 'aistest' }) }).then(r => r.text()));
      const a1 = await p.evaluate(() => fetch('/api/chat?agent=drawing-desk').then(r => r.json()).then(d => d.messages.filter(m => m.who === 'bot').pop().text));
      await p.evaluate(() => fetch('/api/aisensy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'bots', bots: ['drawing-desk', 'nope'] }) }));
      await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'drawing-desk', message: 'aistest' }) }).then(r => r.text()));
      const a2 = await p.evaluate(() => fetch('/api/chat?agent=drawing-desk').then(r => r.json()).then(d => d.messages.filter(m => m.who === 'bot').pop().text));
      const ag = await p.evaluate(() => fetch('/api/aisensy').then(r => r.json())), gk = await p.evaluate(h => fetch('/api/aisensy', { headers: h }).then(r => r.status), H('ritvik@test.in'));
      check(a1 === 'ais off store' && a2 === 'ais on store' && ag.bots.join() === 'drawing-desk' && gk === 403, '💚 AiSensy only for ticked bots; guests cannot open it (v3.17 rev A)');
      await p.evaluate(() => fetch('/api/aisensy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'bots', bots: [] }) })); }
    { // v3.16 rev A: 👔 team member (department head)
      const J = (u, b, h) => p.evaluate(([u, b, h]) => fetch(u, { method: b ? 'POST' : 'GET', headers: h || { 'Content-Type': 'application/json' }, ...(b ? { body: JSON.stringify(b) } : {}) }).then(async r => ({ s: r.status, t: await r.text() })), [u, b, h]);
      await J('/api/settings', { action: 'guestAdd', name: 'Asha', login: 'asha@test.in', bots: ['drawing-desk'], until: '2099-12-31' });
      const tid = (await p.evaluate(() => fetch('/api/settings').then(r => r.json()))).guests.find(g => g.name === 'Asha').id;
      await J('/api/settings', { action: 'guestTeam', id: tid, team: true, dept: 'Accounts' });
      const st1 = await p.evaluate(() => fetch('/api/settings').then(r => r.json())), home = await J('/', null, H('asha@test.in'));
      check(st1.ownBrowser['drawing-desk'] === true && /"team":true/.test(home.t) && /"dept":"Accounts"/.test(home.t), '👔 Team member ON: own browser, app knows team + department (v3.16 rev A)');
      await J('/api/chat', { agent: 'drawing-desk', message: 'teamtest' }, H('asha@test.in'));
      const c1 = JSON.parse((await J('/api/chat?agent=drawing-desk')).t), lt = c1.messages.filter(m => m.who === 'bot').pop().text, pd = c1.pending || [];
      check(/team env 1\|\|1 settings yes pw ok note yes/.test(lt) && pd.length === 2 && pd[0].kapil === false && pd[1].kapil === true,
        '👔 Team run: no auto-send, browser send asks, team-guard on, own browser on, team note; send card = member, payment card = 🔒 Kapil (v3.16 rev A)');
      const sum = JSON.parse((await J('/api/settings', { action: 'teamSumNow' })).t).text || '';
      check(/Team summary/.test(sum) && /Accounts/.test(sum) && /Asha/.test(sum) && /1 kaam diye/.test(sum) && /🔒 1 aapka Haan/.test(sum), '📊 Team daily summary (19:30): tasks, sends, Haan waiting (v3.16 rev A)');
      await J('/api/chat', { agent: 'drawing-desk', message: 'teamtest haan', allowOnce: ['mcp__playwright__browser_click', 'mcp__claude_ai_Zoho_Books__create_customer_payment'] }, H('asha@test.in'));
      const lt2 = JSON.parse((await J('/api/chat?agent=drawing-desk')).t).messages.filter(m => m.who === 'bot').pop().text;
      check(lt2 === 'team allowed pw', '👔 Member Haan opens only their own send, never the 🔒 payment (v3.16 rev A)');
      const sc = [await J('/api/screen?agent=drawing-desk', null, H('asha@test.in')), await J('/api/screen?agent=drawing-desk&mode=mac', null, H('asha@test.in')), await J('/api/screen?agent=linkedin-desk', null, H('asha@test.in')),
        await J('/api/control', { agent: 'drawing-desk', mac: true, type: 'click', x: .5, y: .5 }, H('asha@test.in'))].map(r => r.s);
      check(sc[0] !== 403 && sc.slice(1).every(x => x === 403), '👔 Member Live: only their bot\'s own browser; Mac screen / other bots blocked (v3.16 rev A)');
      const TG = path.join(ROOT, 'chat-app', 'team-guard.js'), TD = path.join(tmp, 'icloud', 'drawing-desk'); fs.mkdirSync(TD, { recursive: true });
      const tgh = (tool, inp) => { const o = execSync('node ' + JSON.stringify(TG), { input: JSON.stringify({ tool_name: tool, tool_input: inp, cwd: tmp }), env: { ...process.env, TOSHI_TEAM: '1', TOSHI_TEAM_DIR: TD, TOSHI_ALLOW: '' } }).toString(); return /"deny"/.test(o) ? 'deny' : 'ok'; };
      const tr = [tgh('Read', { file_path: path.join(TD, 'a.txt') }), tgh('Write', { file_path: 'icloud/drawing-desk/work/new.md' }), tgh('Read', { file_path: 'icloud/linkedin-desk/x.md' }), tgh('Write', { file_path: 'RULEBOOK.md' }),
        tgh('Bash', { command: 'ls' }), tgh('mcp__toshicrm__search_leads', {}), tgh('mcp__toshicrm__update_lead_status', {}), tgh('mcp__claude_ai_Gmail__send_message', {}), tgh('mcp__playwright__browser_click', {}), tgh('Grep', { pattern: 'x' })].join(',');
      check(tr === 'ok,ok,deny,deny,deny,ok,deny,deny,ok,deny', '👔 team-guard: files only in own folder, no Bash, CRM read-only, Kapil\'s Gmail blocked, browser OK (v3.16 rev A)');
      await J('/api/settings', { action: 'guestRemove', id: tid }); }
    const gS = await p.evaluate(h => fetch('/api/settings', { headers: h }).then(r => r.status), H('ritvik@test.in'));
    const gC = await p.evaluate(h => fetch('/api/chat?agent=mr-c', { headers: h }).then(r => r.status), H('ritvik@test.in'));
    const gX = await p.evaluate(h => fetch('/api/agents', { headers: h }).then(r => r.status), H('stranger@test.in'));
    const gO = await p.evaluate(h => fetch('/api/settings', { headers: h }).then(r => r.status), H('kapil@test.in'));
    check(gS === 403 && gC === 403 && gX === 403 && gO === 200, 'Guest blocked from Settings / other bots; stranger blocked; owner OK');
    const wi = await p.evaluate(h => fetch('/api/whoami', { headers: h }).then(r => r.json()), H('ritvik@test.in'));
    check(wi.role === 'guest' && wi.name === 'Ritvik', 'whoami shows guest');
    const gctx = await b.newContext({ viewport: { width: 1200, height: 900 }, extraHTTPHeaders: { 'x-test-login': 'ritvik@test.in' } }); const gp = await gctx.newPage();
    await gp.goto(`http://localhost:${PORT}`); await gp.waitForTimeout(1200);
    check((await gp.locator('#side .agent[data-id]').count()) === 1 && !(await gp.isVisible('#sideSet')) && !(await gp.isVisible('#liveBtn')) && (await gp.textContent('body')).includes('Guest: Ritvik'), 'Guest screen: one bot, no Settings / Live');
    // v2.9 rev B: Kapil's message must show as Kapil on the guest screen
    await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'owner note' }) }).then(r => r.text()));
    await gp.evaluate(() => loadChat()); await gp.waitForTimeout(500);
    const lab = await gp.evaluate(() => [...document.querySelectorAll('#msgs .m.me')].map(m => (m.querySelector('.byl') || {}).textContent + '|' + m.textContent).filter(t => t.includes('owner note')).pop() || '');
    check(lab.startsWith('Kapil|'), 'Guest screen labels Kapil\'s message as Kapil');
    await gp.fill('#inp', 'guest hello'); await gp.click('#sendBtn'); await gp.waitForTimeout(1800); await gp.evaluate(() => loadChat()); await gp.waitForTimeout(400);
    const lc = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()).then(d => d.messages.filter(m => m.who === 'me').pop()));
    check(lc && lc.by === 'Ritvik' && lc.text === 'guest hello', 'Guest message saved with their name');
    const lbot = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()).then(d => d.messages.filter(m => m.who === 'bot').pop()));
    check(lbot && lbot.text === 'guestmode yes', 'Guest run: no connectors, nothing pre-approved');
    // v3.10 rev M: team live: who is on the bot, team chat (never goes to the bot), double-work check
    { const sa = async () => (await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()))).team.people[0].seenAt || 0;
      const s0 = await sa(); await p.waitForTimeout(1100); await gp.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.text())); const s1 = await sa();
      await gp.evaluate(() => fetch('/api/chat?agent=linkedin-desk&act=1').then(r => r.text())); const s2 = await sa();
      check(s1 === s0 && s2 > s1, 'Team live (rev O): only real use of the screen counts (a tab just left open does not)');
      await gp.evaluate(() => fetch('/api/chat?agent=linkedin-desk&act=1').then(r => r.text())); await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk&act=1').then(r => r.text()));
      const offTxt = await p.evaluate(() => { showTeam({ people: [{ name: 'Ritvik', live: false, seenAt: Date.now() - 600000 }], unread: 0 }); const t = $('teamBtn').textContent + '|' + $('teamBtn').title; showTeam(null); return t; });
      check(/⚪ Ritvik offline/.test(offTxt) && /last seen \d\d:\d\d/.test(offTxt), 'Team chip shows ⚪ offline with last seen time');
      const kc = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()));
      check(kc.team && kc.team.people.length === 1 && kc.team.people[0].name === 'Ritvik' && kc.team.people[0].live === true, 'Team live: Kapil sees 🟢 Ritvik live on the shared bot');
      const gc = await gp.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()));
      check(gc.team && gc.team.people[0].name === 'Kapil' && gc.team.people[0].live === true, 'Team live: Ritvik sees 🟢 Kapil live');
      const mc = await p.evaluate(() => fetch('/api/chat?agent=mr-c').then(r => r.json()));
      check(!mc.team, 'Team live: no team chip on a bot without guests');
      await gp.evaluate(() => loadChat()); await gp.waitForTimeout(400);
      check(await gp.isVisible('#teamBtn') && /🟢 Kapil live/.test(await gp.textContent('#teamBtn')), 'Team chip shows on the guest screen');
      const before = kc.messages.length; const pCur = await p.evaluate(() => cur); await p.evaluate(() => selectChat('mr-c')); await p.waitForTimeout(300);
      await gp.click('#teamBtn'); await gp.waitForTimeout(400); await gp.fill('#teamInp', 'Sir ENG-003 main kar raha hoon'); await gp.press('#teamInp', 'Enter'); await gp.waitForTimeout(800);
      const kc2 = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()));
      { const al = await p.evaluate(() => fetch('/api/agents').then(r => r.json())); const li = al.find(a => a.id === 'linkedin-desk'); await p.waitForTimeout(4500);
        check(li.teamUnread === 1 && await p.locator('#side .agent[data-id="linkedin-desk"] .tbadge').count() === 1, 'Team chat: 💬 badge on the bot in Kapil\'s sidebar (v3.11 rev G)'); }
      await p.evaluate(c => selectChat(c), pCur); await p.waitForTimeout(300);
      check(kc2.team.unread === 1 && kc2.messages.length === before, 'Team chat: Kapil gets 1 unread, nothing goes to the bot');
      const tk = await p.evaluate(() => fetch('/api/teamchat?agent=linkedin-desk').then(r => r.json()));
      const kc3 = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()));
      check(tk.msgs.length === 1 && tk.msgs[0].from === 'Ritvik' && /ENG-003/.test(tk.msgs[0].text) && kc3.team.unread === 0, 'Team chat: Kapil reads Ritvik\'s message, unread clears');
      const gx = await gp.evaluate(() => fetch('/api/teamchat?agent=mr-c').then(r => r.status));
      check(gx === 403, 'Team chat: guest cannot open another bot\'s team chat');
      await gp.click('#teamX');
      await p.evaluate(() => fetch('/api/teamchat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', text: 'Theek hai Ritvik' }) })); await gp.waitForTimeout(5000);
      check(await gp.isVisible('#teamBox') && /Theek hai Ritvik/.test(await gp.textContent('#teamMsgs')), 'Team chat: new message opens the box by itself on the guest screen (v3.11 rev G)');
      { const t2 = await p.evaluate(() => fetch('/api/teamchat?agent=linkedin-desk').then(r => r.json())); const mine = t2.msgs.filter(m => m.from === 'Kapil').pop();
        check(mine && t2.reads.Ritvik >= mine.ts, 'Team chat: ✓✓ dekha when the guest has read it (v3.11 rev G)'); }
      await gp.click('#teamX');
      await gp.fill('#inp', 'owner note again'); await gp.click('#sendBtn'); await gp.waitForTimeout(500);
      const dup = await gp.isVisible('#dupBox') && /Kapil/.test(await gp.textContent('#dupNote'));
      await gp.click('#dupNo'); await gp.waitForTimeout(200);
      const kc4 = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()));
      check(dup && (await gp.inputValue('#inp')) === 'owner note again' && kc4.messages.length === kc3.messages.length, "Double-work check: a similar command Kapil sent asks first; '✕ Ruko' keeps the text, nothing sent");
      await gp.fill('#inp', ''); }
    // v3.10 rev N: on a shared bot Kapil's message is marked as Kapil's (the bot must not take him for the guest)
    { const lastBot = () => p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()).then(d => d.messages.filter(m => m.who === 'bot').pop().text));
      await gp.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'whoistest g' }) }).then(r => r.text()));
      const g1 = await lastBot();
      await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'whoistest k' }) }).then(r => r.text()));
      const k1 = await lastBot();
      await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'mr-c', message: 'whoistest m' }) }).then(r => r.text()));
      const m1 = await p.evaluate(() => fetch('/api/chat?agent=mr-c').then(r => r.json()).then(d => d.messages.filter(m => m.who === 'bot').pop().text));
      check(g1 === 'who guest' && k1 === 'who kapil' && m1 === 'who nobody', 'Shared bot: guest message marked GUEST, Kapil\'s marked KAPIL (owner); bots without guests unchanged'); }
    // v3.10 rev T: guest read-only Google connectors, locked to the folders / files Kapil listed
    { const st = await p.evaluate(() => fetch('/api/settings').then(r => r.json())); const gid = (st.guests || []).find(g => g.name === 'Ritvik').id;
      const sv = await p.evaluate(id => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'guestReads', id, tools: ['drive', 'sheets', 'evil'], links: 'https://drive.google.com/drive/folders/1hsYZPK07Fk--DIgs_QvL6UseMS_y6vfw\nhttps://docs.google.com/spreadsheets/d/1oMrurD5MId5L-CvtCdJlIEmVxD08KkdTrB6KqsI0YrI/edit' }) }).then(r => r.json()), gid);
      await gp.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'guestreadtest' }) }).then(r => r.text()));
      const gr = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()).then(d => d.messages.filter(m => m.who === 'bot').pop().text));
      await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'guestreadtest' }) }).then(r => r.text()));
      const kr = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()).then(d => d.messages.filter(m => m.who === 'bot').pop().text));
      const bad = await p.evaluate(id => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'guestReads', id, tools: ['drive'], links: 'hello' }) }).then(r => r.status), gid);
      check(sv.ok && gr === 'gr 1|drive sheets|1hsYZPK07Fk--DIgs_QvL6UseMS_y6vfw 1oMrurD5MId5L-CvtCdJlIEmVxD08KkdTrB6KqsI0YrI' && kr === 'gr ||' && bad === 400, 'Guest read access: guest run gets only the ticked read connectors + listed folder ids; Kapil runs unaffected; no link = refused');
      { // v3.15 rev A: guest may WRITE Sheets (cells / rows) inside the listed folders when Kapil ticks it
        const sw = await p.evaluate(id => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'guestReads', id, tools: ['drive', 'sheets'], write: true, links: 'https://docs.google.com/spreadsheets/d/1oMrurD5MId5L-CvtCdJlIEmVxD08KkdTrB6KqsI0YrI/edit' }) }).then(r => r.json()), gid);
        const st2 = await p.evaluate(() => fetch('/api/settings').then(r => r.json())), g2 = (st2.guests || []).find(g => g.name === 'Ritvik');
        const HK = path.join(__dirname, '..', '.claude', 'hooks', 'guest-read.js'), lg = path.join(tmp, 'gw-log.jsonl'), SID = '1oMrurD5MId5L-CvtCdJlIEmVxD08KkdTrB6KqsI0YrI';
        const hk = (tool, inp, w) => { const o = execSync('node ' + JSON.stringify(HK), { input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: tool, tool_input: inp }), env: { ...process.env, TOSHI_GUEST: '1', TOSHI_GUEST_NAME: 'Ritvik', TOSHI_GUEST_TOOLS: 'drive sheets', TOSHI_GUEST_ROOTS: SID, TOSHI_GUEST_SEEN: path.join(tmp, 'gw-seen.json'), TOSHI_GUEST_LOG: lg, TOSHI_GUEST_WRITE: w ? 'sheets' : '' } }).toString(); return /"deny"/.test(o) ? 'deny' : 'ok'; };
        const W = 'mcp__claude_ai_Google_Sheets__update_values';
        const r1 = hk(W, { spreadsheetId: SID, range: 'Responses!F2:F37' }, true), r2 = hk(W, { spreadsheetId: SID, range: 'A1' }, false), r3 = hk(W, { spreadsheetId: '1zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz', range: 'A1' }, true),
          r4 = hk('mcp__claude_ai_Google_Sheets__update_spreadsheet', { spreadsheetId: SID }, true), r5 = hk('mcp__claude_ai_Google_Drive__trash_file', { fileId: SID }, true), r6 = hk('mcp__claude_ai_Google_Sheets__append_values', { spreadsheetId: SID, range: 'A:A' }, true);
        const wl = fs.readFileSync(lg, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(x => x.write);
        check(sw.ok && g2.reads && g2.reads.write === 'sheets' && [r1, r2, r3, r4, r5, r6].join(',') === 'ok,deny,deny,deny,deny,ok' && wl.length === 2 && /F2:F37/.test(wl[0].what),
          '✏️ Guest Sheets write: ON = cells / rows only inside listed files; OFF, outside file, tab delete, Drive trash = blocked; every write logged (v3.15 rev A)');
        // v3.15 rev C: whole-folder edit (add / edit / move; delete = move to _superseded; trash / share = blocked)
        const hk2 = (tool, inp) => { const o = execSync('node ' + JSON.stringify(HK), { input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: tool, tool_input: inp }), env: { ...process.env, TOSHI_GUEST: '1', TOSHI_GUEST_NAME: 'Ritvik', TOSHI_GUEST_TOOLS: 'drive sheets docs', TOSHI_GUEST_ROOTS: SID, TOSHI_GUEST_SEEN: path.join(tmp, 'gw-seen.json'), TOSHI_GUEST_LOG: lg, TOSHI_GUEST_WRITE: 'edit' } }).toString(); return /"deny"/.test(o) ? (/_superseded/.test(o) ? 'move' : 'deny') : 'ok'; };
        const D = 'mcp__claude_ai_Google_Drive__', OUT = '1zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz';
        const e = [hk2(D + 'create_file', { title: 'x', parentId: SID }), hk2(D + 'create_file', { title: 'x' }), hk2(D + 'create_file', { title: 'x', parentId: OUT }), hk2(D + 'update_file', { fileId: SID, title: 'new' }), hk2(D + 'update_file', { fileId: SID, parentId: OUT }),
          hk2(D + 'update_file', { fileId: SID, writersCanShare: true }), hk2(D + 'trash_file', { fileId: SID }), hk2(D + 'share_file', { fileId: SID }), hk2('mcp__claude_ai_Google_Docs__update_doc', { documentId: SID, requests: [] }), hk2('mcp__claude_ai_Google_Sheets__update_spreadsheet', { spreadsheetId: SID, requests: [] })].join(',');
        const ex = execSync('node ' + JSON.stringify(HK), { input: JSON.stringify({ hook_event_name: 'PostToolUse', tool_name: D + 'create_file', tool_input: { title: 'x', parentId: SID }, tool_response: { id: '1newfileAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' } }), env: { ...process.env, TOSHI_GUEST: '1', TOSHI_GUEST_TOOLS: 'drive', TOSHI_GUEST_ROOTS: SID, TOSHI_GUEST_SEEN: path.join(tmp, 'gw-seen.json'), TOSHI_GUEST_WRITE: 'edit' } }) && hk2('mcp__claude_ai_Google_Docs__update_doc', { documentId: '1newfileAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', requests: [] });
        check(e === 'ok,deny,deny,ok,deny,deny,move,deny,ok,ok' && ex === 'ok', '🗂 Guest folder edit: add / edit / move inside the folder; outside, no folder, share, permissions = blocked; delete → move to _superseded; new files editable (v3.15 rev C)'); }
      await p.evaluate(id => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'guestReads', id, tools: [], links: '' }) }), gid); }
    // v2.9 rev E: the guest sees live progress of a task Kapil started
    p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'slowprogress' }) }).then(r => r.text()));
    await gp.waitForTimeout(5500);
    check((await gp.locator('#msgs .m.livep').count()) >= 1 && (await gp.textContent('#msgs')).includes('step one done'), 'Guest sees live progress of Kapil\'s task');
    await gp.waitForTimeout(4500);
    // v2.9 1-tap submit: guest asks, owner approves
    await gp.fill('#inp', 'submittest'); await gp.click('#sendBtn'); await gp.waitForTimeout(1800); await gp.evaluate(() => loadChat()); await gp.waitForTimeout(500);
    check((await gp.textContent('#msgs')).includes('Waiting for Kapil') && (await gp.locator('#msgs .sreq .okb').count()) === 0, 'Guest sees submit request waiting (no approve button)');
    const rq = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()).then(d => d.requests.pop()));
    check(rq && rq.by === 'Ritvik' && rq.status === 'waiting', 'Submit request saved for Kapil');
    const gq = await gp.evaluate(id => fetch('/api/submitreq', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', id, action: 'approve' }) }).then(r => r.status), rq.id);
    check(gq === 403, 'Guest cannot approve');
    await p.evaluate(() => selectChat('linkedin-desk')); await p.waitForTimeout(1200);
    await p.locator('#msgs .sreq .okb').last().click(); await p.waitForTimeout(2000);
    const rq2 = await p.evaluate(id => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()).then(d => ({ r: d.requests.find(x => x.id === id), last: d.messages.filter(m => m.who === 'me').pop().text })), rq.id);
    check(rq2.r.status === 'approved' && rq2.last.includes('Kapil approved submit'), 'Kapil ✅ starts the submit run');
    // v3.4 guest Haan: Ritvik's approval counts for docs when switched ON; Kapil gets a card with 👍 / ↩
    const gid = await p.evaluate(() => fetch('/api/settings').then(r => r.json()).then(s => s.guests.find(g => g.name === 'Ritvik').id));
    await p.evaluate(id => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'guestApprove', id }) }), gid);
    await gp.fill('#inp', 'gaptest'); await gp.click('#sendBtn'); await gp.waitForTimeout(1800); await gp.evaluate(() => loadChat()); await gp.waitForTimeout(500);
    check((await gp.textContent('#msgs')).includes('Done yes') && (await gp.locator('#msgs .sgap').count()) >= 1 && (await gp.locator('#msgs .sgap .okb').count()) === 0, 'Approving guest: bot told Haan counts; guest sees note without Kapil buttons');
    const gu = await gp.evaluate(() => fetch('/api/guestapproval', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', id: 'x', action: 'undo' }) }).then(r => r.status));
    check(gu === 403, 'Guest cannot undo / check approvals');
    await p.evaluate(() => loadChat()); await p.waitForTimeout(700);
    await p.locator('#msgs .sgap .okb').last().click(); await p.waitForTimeout(700);
    const ga = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()).then(d => d.approvals.pop()));
    check(ga && ga.by === 'Ritvik' && ga.status === 'checked' && ga.files.includes('mock.html'), 'Kapil 👍 marks the guest-approved change checked');
    await p.evaluate(id => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'guestApprove', id }) }), gid);
    await p.evaluate(() => selectChat('mr-c')); await p.waitForTimeout(600);
    // v3.10 rev W: guest push: the guest's own phone gets their task, Kapil's task on their bot; never Kapil's alerts; Kapil's phone list stays his
    { const crypto = require('crypto'), http = require('http'), PUSH = require(path.join(ROOT, 'chat-app', 'push.js'));
      const ua = crypto.createECDH('prime256v1'); ua.generateKeys(); const auth = PUSH.b64u(crypto.randomBytes(16)); const got = [];
      const rcv = http.createServer((q, r) => { const ch = []; q.on('data', c => ch.push(c)); q.on('end', () => { got.push(Buffer.concat(ch)); r.writeHead(201); r.end(); }); });
      await new Promise(r => rcv.listen(0, r)); const ep = 'http://localhost:' + rcv.address().port + '/gpush';
      const dec = i => { try { return JSON.parse(PUSH.decryptForTest(ua.getPrivateKey(), auth, got[i])); } catch { return null; } };
      const sr = await gp.evaluate(b => fetch('/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json()), { sub: { endpoint: ep, keys: { p256dh: PUSH.b64u(ua.getPublicKey()), auth } }, device: 'Ritvik phone' });
      const ownerDev = await p.evaluate(() => fetch('/api/push/key').then(r => r.json()).then(d => d.devices.map(x => x.device)));
      const n0 = got.length; await p.evaluate(() => fetch('/api/push/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })); await p.waitForTimeout(800); const ownerLeak = got.length !== n0;
      await gp.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'guest push check' }) }).then(r => r.text())); await p.waitForTimeout(1200);
      const g1 = dec(got.length - 1);
      await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'owner push check' }) }).then(r => r.text())); await p.waitForTimeout(1200);
      const g2 = dec(got.length - 1);
      const botOff = await gp.evaluate(() => fetch('/api/push/bot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'linkedin-desk', off: true }) }).then(r => r.status));
      const gcount = await p.evaluate(() => fetch('/api/settings').then(r => r.json()).then(s => (s.gPush || {}).Ritvik));
      check(sr.ok && sr.devices === 1 && !ownerDev.includes('Ritvik phone') && !ownerLeak && g1 && /done ✅$/.test(g1.title) && g1.body && g2 && /Kapil ka kaam done/.test(g2.title) && /owner push check/.test(g2.body) && botOff === 403 && gcount === 1, "Guest push: guest's phone gets their task + Kapil's task on their bot; Kapil's alerts / device list stay his; guest cannot change Kapil's push settings");
      await gp.evaluate(e => fetch('/api/push/unsubscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: e }) }), ep); rcv.close(); }
    // v3.10 rev X: Netlify deploy without a card only for ticked bots (never a guest run); every deploy logged
    { await p.evaluate(() => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'netlify', bots: ['linkedin-desk'], sites: 'https://toshicrm.netlify.app/\nhttp://evil.local/' }) }));
      const st = await p.evaluate(() => fetch('/api/settings').then(r => r.json()));
      const last = () => p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()).then(d => d.messages.filter(m => m.who === 'bot').pop().text));
      await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'nlenvtest' }) }).then(r => r.text())); const k = await last();
      await gp.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'nlenvtest' }) }).then(r => r.text())); const g = await last();
      await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'deploytest' }) }).then(r => r.text()));
      const sends = await p.evaluate(() => fetch('/api/sends').then(r => r.json()));
      check(k === 'nl [1]' && g === 'nl []' && st.netlifyBotsView.join() === 'linkedin-desk' && st.netlifySitesView.join() === 'https://toshicrm.netlify.app/' && sends.some(x => x.tool === '🚀 Netlify deploy' && x.to === 'site-abc123'), 'Netlify: deploy allowed only for ticked bots (not in a guest run), sites list https only, every deploy logged');
      await p.evaluate(() => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'netlify', bots: [], sites: '' }) })); }
    // v3.10 rev Y: a reply naming a file that does not exist -> FILE-CHECK note + one automatic FILE-FIX run (no loop); a wrong sub-folder still opens by name
    { fs.mkdirSync(path.join(tmp, 'icloud', 'linkedin-desk', 'work', 'vasooli'), { recursive: true }); fs.writeFileSync(path.join(tmp, 'icloud', 'linkedin-desk', 'work', 'vasooli', 'reminder_mock_16-12-2026.html'), '<h1>ok</h1>');
      const st1 = await p.evaluate(() => fetch('/api/file?agent=linkedin-desk&path=' + encodeURIComponent('icloud/linkedin-desk/work/reminder_mock_16-12-2026.html')).then(r => r.status));
      await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'filechecktest' }) }).then(r => r.text()));
      await p.waitForTimeout(6000);
      const fc = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json())); const bm = fc.messages.filter(m => m.who === 'bot').slice(-2).map(m => m.text);
      const fixes = fc.messages.filter(m => /📁 FILE-FIX/.test(m.text || '')).length;
      check(st1 === 200 && /⚠️ FILE-CHECK: icloud\/linkedin-desk\/work\/nofile_16-12-2026\.html.*apne aap/.test(bm[0] || '') && /your last reply named/.test(bm[1] || '') && fixes === 1 && !(fc.queue || []).length, 'File check: wrong sub-folder still opens; a missing file gets a FILE-CHECK note and one automatic fix run (no loop)'); }
    // v3.10 rev Z: 🙏 Haan inbox (owner only), ☀️ morning brief (free part), 🩺 weekly health report, settings
    { const J = (u, b) => p.evaluate(([u, b]) => fetch(u, b ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : {}).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) })), [u, b]);
      await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'haansqltest' }) }).then(r => r.text()));
      const ib = await J('/api/inbox'); const it = (ib.j.pending || []).find(x => x.agent === 'linkedin-desk' && x.kind === 'haan');
      const gIb = await gp.evaluate(() => fetch('/api/inbox').then(r => r.status));
      await p.evaluate(() => inboxLoad()); const btnShown = await p.locator('#inboxBtn').isVisible();
      await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: '❌ Nahi (Haan card se): skip' }) }).then(r => r.text()));
      const ib2 = await J('/api/inbox'); const doneT = (ib2.j.done || []).some(x => x.agent === 'linkedin-desk' && x.res === 'nahi');
      check(ib.s === 200 && it && /execute_sql$/.test(it.items[0].tool) && gIb === 403 && btnShown && !(ib2.j.pending || []).some(x => x.agent === 'linkedin-desk') && doneT, 'Haan inbox: shows every waiting Haan card (all bots) with its tool, header 🙏 button, done today list; guests cannot open it');
      const sv = await J('/api/settings', { action: 'brief', on: true, time: '9:05', days: [1, 2, 3], smart: false, guests: true });
      const hv = await J('/api/settings', { action: 'health', on: true, dow: 1, time: '08:47' }); const st = (await J('/api/settings')).j;
      const br = await J('/api/brief', { kind: 'brief' }); const he = await J('/api/brief', { kind: 'health' });
      const mc = (await J('/api/chat?agent=mr-c')).j.messages.filter(m => m.who === 'bot').slice(-2).map(m => m.text).join('\n');
      const gBr = await gp.evaluate(() => fetch('/api/brief', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(r => r.status));
      check(sv.s === 200 && hv.s === 200 && st.briefView.time === '09:05' && st.briefView.smart === false && st.healthView.time === '08:47' && br.s === 200 && br.j.smart === false && /☀️ Suprabhat Kapil ji/.test(br.j.text) && /Aaj ke schedule/.test(br.j.text) && he.s === 200 && /Hafte ki health report/.test(he.j.text) && /Suprabhat/.test(mc) && /health report/.test(mc) && gBr === 403, 'Morning brief (free part) + weekly health report go to Mr. C chat; settings saved; guests cannot make them');
      await J('/api/settings', { action: 'brief', on: true, time: '09:00', days: [1, 2, 3, 4, 5, 6], smart: true, guests: true }); }
    await gctx.close();
    // v3.4 uptime watch
    await p.evaluate(port => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'uptime', on: true, sites: 'App | http://localhost:' + port + '/\nDead | http://localhost:1/' }) }), PORT);
    await p.waitForTimeout(5000);
    const uv = await p.evaluate(() => fetch('/api/settings').then(r => r.json()).then(s => s.uptimeView));
    check(uv && uv.sites[0].st && uv.sites[0].st.ok === true && uv.sites[1].st && uv.sites[1].st.ok === false, 'Uptime: up site green, dead site red after 2 checks');
    // v3.2 rev B: a pin made on another device shows here without reload
    await p.evaluate(() => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'pin', id: 'investor-desk', on: true }) }));
    await p.evaluate(() => loadAgentsQuiet()); await p.waitForTimeout(800);
    check((await p.textContent('#side .agent[data-id="investor-desk"]')).includes('⭐'), 'Pin from another device appears without reload');
    await p.evaluate(() => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'pin', id: 'investor-desk', on: false }) }));
    await p.evaluate(() => loadAgentsQuiet()); await p.waitForTimeout(600);
    // v3.0 scroll stays while reading + search
    await p.evaluate(() => selectChat('linkedin-desk')); await p.waitForTimeout(900);
    await p.evaluate(() => { const m = document.getElementById('msgs'); m.scrollTop = 0; m.dispatchEvent(new Event('scroll')); });
    await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'from other device' }) }).then(r => r.text()));
    await p.waitForTimeout(4800);
    const scv = await p.evaluate(() => ({ top: document.getElementById('msgs').scrollTop, pill: !document.getElementById('newPill').hidden, has: document.getElementById('msgs').textContent.includes('from other device') }));
    check(scv.has && scv.top < 50 && scv.pill, 'Reading position kept when a reply arrives + ⬇ pill shows');
    await p.click('#newPill'); await p.waitForTimeout(200);
    check(await p.evaluate(() => atBottom()) && await p.isHidden('#newPill'), '⬇ pill jumps to the bottom');
    await p.click('#findBtn'); await p.fill('#findQ', 'other device'); await p.waitForTimeout(500);
    check((await p.locator('#msgs mark.fm').count()) >= 1 && /of/.test(await p.textContent('#findN')), '🔍 search highlights matches with count');
    await p.click('#findX'); check((await p.locator('#msgs mark.fm').count()) === 0, '🔍 close clears highlights');
    // v3.8 rev F: own running task: you scroll up to read -> the reply arriving does not pull you down
    for (let i = 0; i < 4; i++) await p.evaluate(i => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'filler ' + i + ' ' + 'lorem ipsum '.repeat(40) }) }).then(r => r.text()), i);
    await p.evaluate(() => { selectChat('mr-c'); }); await p.waitForTimeout(500); await p.evaluate(() => selectChat('linkedin-desk')); await p.waitForTimeout(900);
    await p.fill('#inp', 'slowprogress'); await p.click('#sendBtn'); await p.waitForTimeout(1200);
    const mb = await p.locator('#msgs').boundingBox(); await p.mouse.move(mb.x + mb.width / 2, mb.y + mb.height / 2);
    for (let i = 0; i < 5; i++) { await p.mouse.wheel(0, -300); await p.waitForTimeout(100); }
    await p.waitForTimeout(600); const st0 = await p.evaluate(() => document.getElementById('msgs').scrollTop);
    await p.waitForTimeout(8500); const st1 = await p.evaluate(() => ({ top: document.getElementById('msgs').scrollTop, done: document.getElementById('msgs').textContent.includes('all done') }));
    check(st1.done && Math.abs(st1.top - st0) < 5, 'Own task: reading position kept when the reply arrives');
    // v3.9 live steps (own run) + saved summary; secrets not shown
    await p.evaluate(() => selectChat('mr-c')); await p.waitForTimeout(500);
    await p.fill('#inp', 'stepstest'); await p.click('#sendBtn'); await p.waitForTimeout(1500);
    const lst = await p.evaluate(() => { const b = document.querySelector('#msgs .steps'); return b ? b.textContent : ''; });
    check(/File padhi: ENG-004_vE\.docx/.test(lst) && /Word se PDF bana raha hai/.test(lst) && !/token abc/.test(lst), 'Live steps show each action (no secrets)');
    await p.waitForTimeout(3500);
    check(/✓ \d+ steps/.test(await p.evaluate(() => (document.querySelector('#msgs details.stepsdone') || {}).textContent || '')), 'Finished reply keeps a ✓ N steps summary');
    // v3.9 ↩ Reply: idle -> normal message with quote; busy -> parallel, main task keeps running
    await p.locator('#msgs .m.bot .acts button', { hasText: 'Reply' }).last().click(); await p.waitForTimeout(200);
    check(await p.isVisible('#replyChip') && /Reply/.test(await p.textContent('#sendBtn')), '↩ Reply shows the quote above the typing box');
    await p.fill('#inp', 'yes do it'); await p.click('#sendBtn'); await p.waitForTimeout(1800);
    check(await p.evaluate(() => { const m = [...document.querySelectorAll('#msgs .m.me')].pop(); return !!(m && m.querySelector('.rq') && /PDF ready/.test(m.querySelector('.rq').textContent) && /yes do it/.test(m.textContent)); }), 'Reply bubble shows the quoted message');
    { const a0 = await p.evaluate(() => cur), other = a0 === 'mr-c' ? 'linkedin-desk' : 'mr-c'; // v3.10 rev G: reply + typed text stay with their bot
      await p.locator('#msgs .m.bot .acts button', { hasText: 'Reply' }).last().click(); await p.fill('#inp', 'half typed for this bot');
      await p.evaluate(o => selectChat(o), other); await p.waitForTimeout(900);
      const away = await p.evaluate(() => [document.getElementById('replyChip').hidden, document.getElementById('inp').value, document.getElementById('sendBtn').textContent]);
      await p.evaluate(a => selectChat(a), a0); await p.waitForTimeout(1200);
      const back = await p.evaluate(() => [document.getElementById('replyChip').hidden, document.getElementById('inp').value]);
      check(away[0] === true && away[1] === '' && !/Reply/.test(away[2]) && back[0] === false && back[1] === 'half typed for this bot', 'Switching bots: ↩ reply and typed text stay with their own bot');
      await p.evaluate(() => clearReply()); await p.fill('#inp', ''); }
    await p.fill('#inp', 'slowprogress main job'); await p.click('#sendBtn'); await p.waitForTimeout(1200);
    await p.locator('#msgs .m.bot .acts button', { hasText: 'Reply' }).last().click(); await p.fill('#inp', 'quick reply while busy'); await p.click('#sendBtn'); await p.waitForTimeout(2500);
    const rb = await p.evaluate(() => ({ par: [...document.querySelectorAll('#msgs .m.me.par, #msgs .m.me.side')].some(m => /quick reply while busy/.test(m.textContent)), q: document.getElementById('queue').textContent.includes('quick reply while busy') }));
    check(rb.par && !rb.q, 'Reply while the bot works runs at once (parallel), not queued');
    await p.waitForTimeout(7000);
    await p.evaluate(() => selectChat('linkedin-desk')); await p.waitForTimeout(900);
    // v3.8 rev H: far up -> '⬇ Neeche jao' button; back after a 2+ min gap -> opens at the latest message
    { const mb2 = await p.locator('#msgs').boundingBox(); await p.mouse.move(mb2.x + mb2.width / 2, mb2.y + mb2.height / 2);
      for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, -400); await p.waitForTimeout(60); } await p.waitForTimeout(400);
      const pl = await p.evaluate(() => [!document.getElementById('newPill').hidden, document.getElementById('newPill').textContent]);
      check(pl[0] && /Neeche|Naya/.test(pl[1]), 'Far up: ⬇ jump button shows');
      await p.evaluate(() => { hiddenAt = Date.now() - 200000; lastFull = 0; wakeRefresh(); }); await p.waitForTimeout(1800);
      check(await p.evaluate(() => atBottom()), 'Back after a gap: chat opens at the latest message'); }
    // v3.8 rev G: the bot is busy with another task -> your message is queued and the bar shows what runs now
    p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'slowprogress OTHER DEVICE TASK' }) }).then(r => r.text()));
    await p.waitForTimeout(5000);
    await p.fill('#inp', 'my new prompt please'); await p.click('#sendBtn'); await p.waitForTimeout(1200);
    const wb = await p.evaluate(() => ({ bar: !document.getElementById('workBar').hidden && document.getElementById('workBar').textContent, q: document.getElementById('queue').textContent, msgs: document.getElementById('msgs').textContent + document.getElementById('queueNote').textContent }));
    check(wb.bar && wb.bar.includes('OTHER DEVICE TASK') && wb.q.includes('my new prompt please') && wb.msgs.includes('queue mein hai'), 'Busy bot: bar shows the running task, my prompt shown in the queue');
    await p.waitForTimeout(12000);
    await p.evaluate(() => selectChat('mr-c')); await p.waitForTimeout(600);
    // v3.1 ⚡ parallel while the main task runs, ➕ add to the running task
    await p.fill('#inp', 'slowtask main'); await p.click('#sendBtn'); await p.waitForTimeout(600);
    check(await p.isVisible('#parBtn') && await p.isVisible('#steerBtn'), '⚡ and ➕ show while the bot works');
    await p.fill('#inp', 'partest quick'); await p.click('#parBtn'); await p.waitForTimeout(1500);
    const par = await p.evaluate(() => fetch('/api/chat?agent=mr-c').then(r => r.json()));
    check(par.busy && par.messages.some(m => m.side && m.who === 'bot' && m.text === 'par answer fork yes'), '⚡ parallel answer arrives while main task still runs (forked session)');
    check(par.messages.some(m => m.side) && !/^2222/.test(par.sessionId || ''), 'Parallel does not change the main session');
    await p.evaluate(() => loadChat()); await p.waitForTimeout(400);
    check(await p.evaluate(() => [...document.querySelectorAll('#msgs .m.par')].every(b => b.getBoundingClientRect().height > 30 && getComputedStyle(b).overflow !== 'auto')), 'Parallel bubbles are full size (no sidebar style)');
    await p.fill('#inp', 'use montserrat'); await p.click('#steerBtn'); await p.waitForTimeout(5500);
    const st = await p.evaluate(() => fetch('/api/chat?agent=mr-c').then(r => r.json()));
    check(st.messages.some(m => m.who === 'me' && m.text.startsWith('➕ Added to task') && m.text.includes('use montserrat')), '➕ add-to-task continues the task with the new instruction');
    await p.waitForTimeout(1500);
    // v3.3 📁 files open inside the app
    await p.evaluate(() => selectChat('linkedin-desk')); await p.waitForTimeout(900);
    await p.fill('#inp', 'filetest'); await p.click('#sendBtn'); await p.waitForTimeout(1600); await p.evaluate(() => loadChat()); await p.waitForTimeout(400);
    check((await p.locator('#msgs .m.bot').last().locator('.fchip').count()) === 2, 'Kholo chips for files named in the reply (path + bare name)');
    await p.locator('#msgs .m.bot').last().locator('.fchip button').first().click(); await p.waitForTimeout(800);
    check(await p.isVisible('#viewer') && (await p.getAttribute('#vBody iframe', 'sandbox')) === 'allow-scripts allow-popups', 'HTML opens in the viewer (sandboxed)');
    const fr = await p.evaluate(() => fetch('/api/file?agent=linkedin-desk&path=report.md').then(async r => ({ s: r.status, t: await r.text() })));
    check(fr.s === 200 && fr.t.includes('# Report'), 'Bare file name found in the bot folder');
    const hd = await p.evaluate(() => fetch('/api/file?agent=linkedin-desk&path=' + encodeURIComponent('icloud/linkedin-desk/work/mock.html')).then(r => r.headers.get('content-security-policy')));
    check(/sandbox/.test(hd || ''), 'Bot HTML served with sandbox header');
    const tr = await p.evaluate(() => fetch('/api/file?agent=linkedin-desk&path=' + encodeURIComponent('icloud/../../etc/passwd')).then(r => r.status));
    const gs = await p.evaluate(() => fetch('/api/file?agent=linkedin-desk&path=' + encodeURIComponent('icloud/shared/work/secret.txt'), { headers: { 'x-test-login': 'ritvik@test.in' } }).then(r => r.status));
    const go = await p.evaluate(() => fetch('/api/file?agent=linkedin-desk&path=' + encodeURIComponent('icloud/linkedin-desk/work/mock.html'), { headers: { 'x-test-login': 'ritvik@test.in' } }).then(r => r.status));
    check(tr === 404 && gs === 404 && go === 200, 'No path escape; guest only sees their bot folder');
    await p.click('#vList'); await p.waitForTimeout(500);
    check((await p.locator('#vBody .frow').count()) >= 2, '📁 Files list shows the bot folder');
    await p.click('#vX'); await p.evaluate(() => selectChat('mr-c')); await p.waitForTimeout(600);
    // v1.9 rev B: long scheduled message shows short
    await p.evaluate(() => addMsg('me', '⏰ Scheduled 19:00 IST\n' + 'LinkedIn evening desk steps '.repeat(20), 'x'));
    const lm = p.locator('#msgs .m.me').last();
    check((await lm.textContent()).length < 200 && (await lm.locator('.more').count()) === 1, 'Long scheduled message is short');
    await lm.locator('.more').click(); check((await lm.textContent()).length > 400, 'Poora dekhein shows full text');
    // v1.6 queue: type while the bot works
    await p.fill('#inp', 'slowtask one'); await p.click('#sendBtn'); await p.waitForTimeout(400);
    check(!(await p.isDisabled('#sendBtn')) && (await p.isVisible('#stopBtn')), 'Send stays open + stop button while working');
    await p.fill('#inp', 'queued two'); await p.click('#sendBtn'); await p.waitForTimeout(500);
    check((await p.isVisible('#queue')) && (await p.textContent('#queue')).includes('queued two'), 'Message goes to queue while working');
    await p.evaluate(() => fetch('/api/queue', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'mr-c', action: 'add', message: 'added elsewhere' }) }));
    await p.waitForTimeout(4600);
    check((await p.textContent('#queue')).includes('added elsewhere'), 'Queue added from another device shows while my task runs');
    await p.waitForTimeout(9000);
    const t = await p.textContent('#msgs');
    check(t.includes('slowtask one') && t.includes('Smoke test reply: queued two'), 'Queued message runs after the current task');
    await p.click('#side >> text=Settings'); await p.waitForTimeout(1500);
    check(await p.inputValue('#nTopic') === 'toshi-smoke123', 'Settings: ntfy topic loads');
    check(await p.inputValue('#tmGroup') === 'Toshi Bot Team', 'Settings: Team Desk group loads');
    check((await p.inputValue('#tmMembers')).includes('Manoj'), 'Settings: team members load');
    check(await p.isChecked('#tmOn'), 'Settings: Team Desk ON loads');
    check(await p.inputValue('#dayAlert') === '60', 'Settings: daily alert loads');
    check(!(await p.isDisabled('#tmSave')), 'Settings: Save buttons enabled');
    check((await p.locator('#agentList .item').count()) >= 3, 'Settings: My agents list loads');
    check((await p.textContent('#usageBox')).includes('Schedules + 👁 Watch') && (await p.locator('#usageBox .wkchart svg polygon').count()) === 4, 'Weekly usage: by source + chart');
    await p.locator('#usageBox .wkseg button', { hasText: 'By bot' }).click(); await p.waitForTimeout(200);
    check((await p.locator('#usageBox .wkrow').count()) >= 2, 'Weekly usage: by bot');
    check(await p.isChecked('#zohoDrafts'), 'Settings: Zoho Books drafts ON by default');
    await p.evaluate(() => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'agentGroup', id: 'linkedin-desk', gid: '' }) }));
    // v3.11 rev C order: Mr. C first, pinned A→Z, then others A→Z; no ▲▼ buttons for bots
    { const al = await p.evaluate(() => fetch('/api/agents').then(r => r.json()));
      const nm = l => l.map(a => a.name.toLowerCase()), sorted = l => nm(l).every((v, i, x) => !i || x[i - 1].localeCompare(v, 'en', { numeric: true }) <= 0);
      const rest = al.slice(1), pin = rest.filter(a => a.pinned), oth = rest.filter(a => !a.pinned);
      check(al[0].id === 'mr-c' && rest.findIndex(a => !a.pinned) >= pin.length && sorted(pin) && sorted(oth), 'Order: Mr. C first, pinned A→Z, others A→Z (v3.11 rev C)');
      check(await p.locator('#agentList button.mv').count() === 0, 'Settings: no ▲ ▼ for bots (auto A→Z)'); }
    { const gn = (await p.evaluate(() => fetch('/api/groups').then(r => r.json()))).map(g => g.name.toLowerCase());
      check(gn.every((v, i, x) => !i || x[i - 1].localeCompare(v, 'en', { numeric: true }) <= 0) && await p.locator('#groupList button.mv').count() === 0, 'Groups A→Z, no ▲ ▼ (v3.11 rev D)'); }
    await p.locator('#agentList button', { hasText: '👁 Watch' }).first().click(); await p.waitForTimeout(300);
    check(await p.locator('#agentList .watchbox').count() === 1, 'Settings: 👁 Watch panel opens');
    await p.evaluate(() => openAdd()); await p.waitForTimeout(300);
    check(await p.evaluate(() => [...document.querySelectorAll('#fTools input:checked')].map(i => i.parentElement.textContent).join('|').includes('Prabhu ToshiCrm')), 'Add agent: Prabhu ToshiCrm ticked by default');
    await p.evaluate(() => { document.getElementById('overlay').hidden = true; });
    check((await p.textContent('#groupList')).includes('Software Bots'), 'Settings: groups list loads');
    const ml0 = await p.evaluate(() => fetch('/api/memory').then(r => r.json()).then(l => l.map(x => x.limit)));
    check(ml0.length && ml0.every(x => x === 96 * 1024), 'Memory: every bot 96 KB by default (v3.15 rev D)');
    await p.evaluate(() => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'memLimit', id: 'linkedin-desk', kb: 24 }) }));
    const ml = await p.evaluate(() => fetch('/api/memory').then(r => r.json()).then(l => l.find(x => x.id === 'linkedin-desk').limit));
    check(ml === 24 * 1024, 'Memory limit per bot can be raised (24 KB)');
    await p.waitForTimeout(400); check((await p.textContent('#memList')).includes('Shared (all bots)') && (await p.textContent('#memList')).includes('points'), 'Settings: memory list loads');
    check((await p.textContent('#usageBox')).includes('₹0'), 'Settings: usage loads');
    await p.click('#tabSched'); await p.waitForTimeout(300); check(await p.isVisible('#sSave'), 'Schedules tab opens');
    // v3.5 rev B: slow network: the old bot's chat must not show under the new bot (phone switching)
    await p.evaluate(() => selectChat('linkedin-desk')); await p.waitForTimeout(900);
    const liText = (await p.textContent('#msgs')).slice(0, 40);
    await p.evaluate(() => selectChat('mr-c')); await p.waitForTimeout(900);
    await p.route('**/api/chat?agent=linkedin-desk', async r => { await new Promise(z => setTimeout(z, 2000)); r.continue(); });
    await p.evaluate(() => { selectChat('linkedin-desk'); setTimeout(() => selectChat('investor-desk'), 200); }); await p.waitForTimeout(3000);
    await p.unroute('**/api/chat?agent=linkedin-desk');
    check((await p.textContent('#hname')) === 'Investor Desk' && !(await p.textContent('#msgs')).includes(liText) && (await p.locator('#side .agent.on').getAttribute('data-id')) === 'investor-desk', 'Fast bot switch: late answer of the old bot is ignored');
    // v3.7 failed scheduled run: red card + 🔁, network error auto-retries once
    const api = (u, b) => p.evaluate(([u, b]) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json()), [u, b]);
    const schedIdOf = task => p.evaluate(t => fetch('/api/schedules').then(r => r.json()).then(l => (l.find(x => x.task === t) || {}).id), task);
    await api('/api/schedules', { agent: 'investor-desk', times: '03:00', days: [], task: 'runfailtest' });
    const rfId = await schedIdOf('runfailtest'); await api('/api/schedules', { action: 'update', id: rfId, times: '03:00', task: 'runfailtest', days: [], precheck: true });
    check((await p.evaluate(id => fetch('/api/schedules').then(r => r.json()).then(l => l.find(x => x.id === id).precheck), rfId)) === true, 'Schedule pre-check switch saved');
    await api('/api/schedules', { action: 'run', id: rfId }); await p.waitForTimeout(2500);
    let fc = await p.evaluate(() => fetch('/api/chat?agent=investor-desk').then(r => r.json()));
    const ff = (fc.fails || []).pop();
    check(ff && ff.reason === 'LinkedIn login wall' && ff.status === 'new' && fc.messages.some(m => /^Stopped\.\n🔴 Run failed \[f:/.test(m.text)), 'RUN-FAILED: failed card saved (no auto-retry for login wall)');
    await p.evaluate(() => { document.getElementById('auto').hidden = true; selectChat('mr-c'); }); await p.waitForTimeout(600); await p.evaluate(() => selectChat('investor-desk')); await p.waitForTimeout(1200);
    check((await p.locator('#msgs .sfail .okb').count()) >= 1, 'Failed card shows 🔁 Dobara chalao');
    await api('/api/runfail', { agent: 'investor-desk', id: ff.id, action: 'retry' }); await p.waitForTimeout(2500);
    fc = await p.evaluate(() => fetch('/api/chat?agent=investor-desk').then(r => r.json()));
    check(fc.fails.find(x => x.id === ff.id).status === 'rerun' && fc.messages.some(m => m.who === 'me' && /Dobara chalao \(Kapil\)/.test(m.text)), '🔁 Dobara chalao re-runs the task');
    await api('/api/schedules', { agent: 'investor-desk', times: '03:10', days: [], task: 'netfailtest' });
    await api('/api/schedules', { action: 'run', id: await schedIdOf('netfailtest') }); await p.waitForTimeout(8000);
    fc = await p.evaluate(() => fetch('/api/chat?agent=investor-desk').then(r => r.json()));
    check(fc.messages.some(m => m.who === 'me' && /Auto-retry/.test(m.text)), 'Network error: auto-retry runs once');
    check(fc.messages.filter(m => m.who === 'me' && /Auto-retry/.test(m.text)).length === 1, 'Auto-retry only once');
    // v3.11 rev B: browser-connect failure in a scheduled run -> no red push first time, quiet auto-retry
    await api('/api/schedules', { agent: 'mr-c', times: '03:11', days: [], task: 'browserfailtest' });
    await api('/api/schedules', { action: 'run', id: await schedIdOf('browserfailtest') }); await p.waitForTimeout(8000);
    { const bc = await p.evaluate(() => fetch('/api/chat?agent=mr-c').then(r => r.json()));
      const bf = bc.fails.filter(x => /browser connect/.test(x.reason));
      check(bf.length >= 1 && bc.messages.filter(m => m.who === 'me' && /Auto-retry/.test(m.text)).length === 1, 'Browser connect fail: quiet auto-retry once (v3.11 rev B)'); }
    { // v3.12 rev A: 📬 WhatsApp Pakka — bot run -> wa.js -> queue -> wa-send (no clicking) -> sent; group by search + header check; guards
      const waCh = spawn(chromium.executablePath(), ['--headless=new', '--no-sandbox', '--remote-debugging-port=' + WACDP, '--user-data-dir=' + path.join(tmp, '.wa-chrome'), 'about:blank']); await new Promise(r => setTimeout(r, 2500)); // started like browser-mcp.sh on the Mac
      await api('/api/schedules', { agent: 'mr-c', times: '03:12', days: [], task: 'watest' });
      await api('/api/schedules', { action: 'run', id: await schedIdOf('watest') }); // v3.15 rev B: wait until the run answered (an auto-retry of an earlier test can run first)
      for (let i = 0; i < 35; i++) { await p.waitForTimeout(2000); const cc = await p.evaluate(() => fetch('/api/chat?agent=mr-c').then(r => r.json())); if (/✅ Sent to Family|contacts\.json mein nahi/.test(((cc.messages.filter(m => m.who === 'bot').pop() || {}).text) || '')) { await p.waitForTimeout(1500); break; } }
      const wc = await p.evaluate(() => fetch('/api/chat?agent=mr-c').then(r => r.json())); const wt = (wc.messages.filter(m => m.who === 'bot').pop() || {}).text || '';
      if (!/✅ Sent to Family/.test(wt)) console.log('WA DEBUG:', wt.slice(0, 900));
      check(/✅ Sent to Mummy/.test(wt) && /✅ Sent to Family/.test(wt), 'WhatsApp Pakka: bot → wa.js → queue → sent (number link + group search), no clicks (v3.12)');
      check(/contacts\.json mein nahi hai/.test(wt) && /khaali/.test(wt), 'WhatsApp Pakka: unknown / empty contact refused with a clear note');
      const pages = await (await fetch('http://127.0.0.1:' + WACDP + '/json/list')).json(); const wp = pages.find(x => x.url.includes('127.0.0.1:' + WAP));
      check(!!wp, 'WhatsApp Pakka: the one WhatsApp tab was used');
      const nk = execSync('node scripts/wa.js send Mummy "hi" || true', { cwd: tmp, env: { ...process.env, TOSHI_PORT: String(PORT), TOSHI_WA_KEY: '' } }).toString();
      check(/Sirf Kapil ke bot runs/.test(nk), 'WhatsApp Pakka: no run key (guest / outside) = refused');
      const ws = await p.evaluate(() => fetch('/api/wa/status').then(r => r.json()));
      { const ml = await p.evaluate(() => fetch('/api/claudeauth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'mcpList' }) }).then(r => r.json())); const tc = (ml.rows || []).find(r => r.name === 'toshicrm');
        check(tc && tc.ok === true && /apna connector/.test(tc.status), 'Pre-flight: app\'s own toshicrm connector "Pending approval" in mcp list is NOT red (bot runs load it) (v3.15 rev B)'); }
      { const q = JSON.parse(fs.readFileSync(path.join(tmp, 'icloud', 'wa-queue.json'), 'utf8')), y = q.find(z => z.id === 'wastuck1');
        check(y && y.status === 'failed' && y.unsure && /pakka nahi/.test(y.err) && !q.some(z => z.status === 'sending'), 'WhatsApp: message stuck in "sending" after restart = failed (pakka nahi) + push, never resent twice (v3.14 rev B)'); }
      check(ws.ready && ws.lastSent && ws.lastSent.name === 'Family' && ws.queue === 0, 'WhatsApp Pakka: status chip data (ready, last sent, queue 0)');
      { const I = path.join(tmp, 'icloud'), ag = await p.evaluate(() => fetch('/api/agents').then(r => r.json())), list = ag.agents || ag, ids = list.map(x => x.id), sc = JSON.parse(fs.readFileSync(path.join(I, 'schedules.json'), 'utf8')).find(x => x.id === 'swa'), st = JSON.parse(fs.readFileSync(path.join(I, 'app-settings.json'), 'utf8'));
        check(ids.includes('whatsapp-bot') && !ids.includes('diwali-bot') && fs.existsSync(path.join(tmp, '.claude', 'agents', 'whatsapp-bot.md')) && !fs.existsSync(path.join(tmp, '.claude', 'agents', 'diwali-bot.md')) && /name: whatsapp-bot/.test(fs.readFileSync(path.join(tmp, '.claude', 'agents', 'whatsapp-bot.md'), 'utf8')), 'Rename: bot id diwali-bot → whatsapp-bot (agent file, list) (v3.13)');
        check(!fs.existsSync(path.join(I, 'diwali-bot')) && /98765/.test(fs.readFileSync(path.join(I, 'whatsapp-bot', 'contacts.json'), 'utf8')) && fs.readdirSync(path.join(I, '_superseded')).some(x => /^whatsapp-bot-empty-/.test(x)) && fs.existsSync(path.join(I, 'chats', 'whatsapp-bot.json')) && !fs.existsSync(path.join(I, 'chats', 'diwali-bot.json')), 'Rename: iCloud folder + chat moved, clashing empty folder kept in _superseded (nothing deleted)');
        check(sc && sc.agent === 'whatsapp-bot' && !/diwali/.test(sc.task) && st.names['whatsapp-bot'] === 'WhatsApp Bot' && !JSON.stringify(st).includes('diwali-bot') && fs.existsSync(path.join(I, 'shared', 'work', 'whatsapp-bot-rename-report.md')) && fs.existsSync(path.join(tmp, '.claude', 'agents-archive')), 'Rename: schedules + settings updated, report written, old agent file archived'); }
      check(fs.readdirSync(path.join(tmp, 'icloud', 'whatsapp-bot', 'sent')).some(d => /^\d{4}-/.test(d)), 'WhatsApp Pakka: proof screenshots saved in iCloud');
      waCh.kill(); }
    await p.evaluate(() => selectChat('mr-c')); await p.waitForTimeout(600);
    // v3.8 rev C: Excel preview without LibreOffice (values, dd-mm-yyyy dates)
    const xp = await p.evaluate(() => fetch('/api/file?agent=linkedin-desk&path=icloud/linkedin-desk/work/deals.xlsx&preview=1').then(async r => [r.status, r.headers.get('content-type'), await r.text()]));
    check(xp[0] === 200 && /text\/html/.test(xp[1]) && xp[2].includes('Rivanshi Hospitality') && xp[2].includes('Bina team') && xp[2].includes('15000') && xp[2].includes('30-11-2026'), 'Excel preview built in (text, number, date dd-mm-yyyy)');
    const pp = await p.evaluate(() => fetch('/api/file?agent=linkedin-desk&path=icloud/linkedin-desk/work/E6_vs_Nergeco.pptx&preview=1').then(async r => [r.status, r.headers.get('content-type'), await r.text()]));
    check(pp[0] === 200 && /text\/html/.test(pp[1]) && pp[2].includes('E6 vs Nergeco Labo5') && pp[2].includes('Opening speed 2.0 m/s') && pp[2].includes('color:#C01010') && pp[2].includes('Slide 1 / 1') && !/LibreOffice/.test(pp[2]), 'PowerPoint preview built in (no LibreOffice): slides, text, colour');
    // v3.10 rev U: 🔍 ISA review on demand: fresh session (no --resume), verdict card, override logged
    { const P = 'icloud/linkedin-desk/work/E6_vs_Nergeco.pptx';
      const sidBefore = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()).then(d => d.sessionId || ''));
      const rs = await p.evaluate(P => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', mode: 'review', path: P }) }).then(r => r.text().then(t => [r.status, t])), P);
      const rc = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()));
      const lastB = rc.messages.filter(m => m.who === 'bot').pop(), lastM = rc.messages.filter(m => m.who === 'me').pop();
      const bad = await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', mode: 'review', path: '../../etc/passwd' }) }).then(r => r.status));
      const ov = await p.evaluate(P => fetch('/api/reviewnote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', path: P, reason: 'ISA ne verbally ok kiya' }) }).then(r => r.status), P);
      const rc2 = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()));
      const card = await p.evaluate(() => { const c = reviewCard('VERDICT: FAIL | A:1 B:0 C:2\nicloud/x/reviews/a-review.md', 'icloud/x/a.docx'); return c ? c.className + '|' + c.textContent : ''; });
      check(rs[0] === 200 && lastB && lastB.review === P && /^VERDICT: FAIL/.test(lastB.text) && lastM.review === P && (rc.sessionId || '') === sidBefore && bad === 400 && ov === 200 && /✋ ISA review override by Kapil: ISA ne verbally ok kiya/.test(rc2.messages.pop().text) && /rfail/.test(card) && /Class A: 1/.test(card) && /Fixes bot ko bhejo/.test(card), 'ISA review: on-demand fresh run, verdict card (FAIL, Class counts, fix / override / full review), main session untouched, bad path refused, override logged'); }
    // v3.10 rev V: 🛫 pre-flight: needs learnt from the bot's runs; red connector = alert card + schedule held; Skip today
    { await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'en-50129', message: 'usegmailtest' }) }).then(r => r.text()));
      const pg = await p.evaluate(() => fetch('/api/preflight').then(r => r.json()));
      const pc = await p.evaluate(() => fetch('/api/preflight', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'check', agent: 'en-50129' }) }).then(r => r.json()));
      const gm = (pc.items || []).find(i => /Gmail/.test(i.name)), li = (pc.items || []).find(i => /LinkedIn/.test(i.name));
      check((pg.needs['en-50129'] || []).join(',') === 'mcp__claude_ai_Gmail,site:linkedin' && pc.ok === false && gm && gm.level === 'bad' && /Reconnect/.test(gm.fix) && !li && !(pc.items || []).some(i => /Supabase/.test(i.name)), 'Pre-flight: needs learnt from runs (Gmail + LinkedIn), Gmail needing login = red with fix, LinkedIn not checked for a non-LinkedIn bot (v3.17 rev C), unused connectors not checked');
      { const h = await p.evaluate(() => fetch('/api/preflight', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'checkAll' }) }).then(r => r.json()));
        const en = (h.rows || []).find(x => x.id === 'en-50129'), inv = (h.rows || []).find(x => x.id === 'investor-desk'), g2 = await p.evaluate(() => fetch('/api/preflight').then(r => r.json()));
        const ui = await p.evaluate(h => { showHealth(h); return document.getElementById('hcCard').textContent; }, h);
        check(h.red >= 1 && en && en.level === 'bad' && (h.rows[0] || {}).level === 'bad' && en.items.some(i => /Gmail/.test(i.name) && /Reconnect/.test(i.fix)) && g2.health && g2.health.at === h.at
          && fs.readdirSync(path.join(tmp, 'icloud', 'reports')).some(f => /^health-\d\d-\d\d-\d{4}\.md$/.test(f)) && /🔴 1|🔴 [1-9]/.test(ui) && /Fix: /.test(ui), '🩺 Health check: all bots in one card, red first with fix, report saved (v3.14)'); }
      const t = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(11, 16);
      await p.evaluate(t => fetch('/api/schedules', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'en-50129', times: t, days: [], task: 'pfholdtest' }) }), t);
      let sc = null, msgs = [], ibx = [];
      for (let i = 0; i < 40; i++) { await p.waitForTimeout(2000); sc = await p.evaluate(() => fetch('/api/schedules').then(r => r.json()).then(l => l.find(x => x.task === 'pfholdtest'))); msgs = await p.evaluate(() => fetch('/api/chat?agent=en-50129').then(r => r.json()).then(d => d.messages));
        ibx = (await p.evaluate(() => fetch('/api/inbox').then(r => r.json()))).pending.filter(x => x.kind === 'pf' && x.agent === 'en-50129'); if (ibx.length) break; }
      const T = (sc.times || [])[0], held = !!(sc.hold && sc.hold[T]) && !(sc.last && sc.last[T]), alertM = ibx[0] && { text: ibx[0].lines.join(' ') + ' hold' }, noCard = !msgs.some(m => /🛫 Pre-flight/.test(m.text));
      const ran = msgs.some(m => m.who === 'me' && /pfholdtest/.test(m.text));
      await p.evaluate(() => loadChat()).catch(() => {});
      await p.evaluate(a => fetch('/api/preflight', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'skip', id: a[0], t: a[1] }) }), [sc.id, T]);
      const sc2 = await p.evaluate(() => fetch('/api/schedules').then(r => r.json()).then(l => l.find(x => x.task === 'pfholdtest')));
      const ib2 = (await p.evaluate(() => fetch('/api/inbox').then(r => r.json()))).pending.filter(x => x.kind === 'pf' && x.agent === 'en-50129');
      check(held && alertM && /Gmail/.test(alertM.text) && noCard && !ran && sc2.last && sc2.last[T] && !(sc2.hold && sc2.hold[T]) && !ib2.length, 'Pre-flight red at schedule time: alert in 🙏 Inbox (not the chat), run held; Skip today clears the hold and the alert (v3.17 rev C)');
      { // v3.12 rev B: same problem at a 2nd schedule time the same day -> same card updated, no 2nd card
        const n0 = ibx.length;
        const t2 = new Date(Date.now() + 5.5 * 3600e3 + 60e3).toISOString().slice(11, 16);
        await p.evaluate(t => fetch('/api/schedules', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'en-50129', times: t, days: [], task: 'pfholdtest2' }) }), t2);
        for (let i = 0; i < 40; i++) { await p.waitForTimeout(2000); const s3 = await p.evaluate(() => fetch('/api/schedules').then(r => r.json()).then(l => l.find(x => x.task === 'pfholdtest2'))); if (s3 && s3.pf && Object.values(s3.pf).some(v => v.alerted)) break; }
        const m2 = await p.evaluate(() => fetch('/api/chat?agent=en-50129').then(r => r.json()).then(d => d.messages)), cards = (await p.evaluate(() => fetch('/api/inbox').then(r => r.json()))).pending.filter(x => x.kind === 'pf' && x.agent === 'en-50129');
        check(n0 === 1 && cards.length === 1 && cards[0].times.includes(t2) && !m2.some(m => /🛫 Pre-flight/.test(m.text)), 'Pre-flight: same problem at another time = same Inbox alert updated, no chat card, no new push (v3.17 rev C)');
        const s4 = await p.evaluate(() => fetch('/api/schedules').then(r => r.json()).then(l => l.find(x => x.task === 'pfholdtest2'))); if (s4) await p.evaluate(id => fetch('/api/schedules', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'delete', id }) }), s4.id); }
      await p.evaluate(id => fetch('/api/schedules', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'delete', id }) }), sc.id); }
    // v3.8 rev E: a bare file name the bot wrote is found anywhere in iCloud (owner only)
    const fb = await p.evaluate(() => fetch('/api/file?agent=linkedin-desk&path=TRAC-PSD-RAMS-002_vE.pdf').then(r => r.status));
    const nf = await p.evaluate(() => fetch('/api/file?agent=linkedin-desk&path=nothing_here.pdf').then(async r => [r.status, r.headers.get('content-type')]));
    check(fb === 200 && nf[0] === 404 && /text\/html/.test(nf[1]), 'Kholo finds a bare file name anywhere in iCloud; friendly not-found page');
    const dd = await p.evaluate(() => fetch('/api/file?agent=linkedin-desk&path=C-009_Annex_vB.xlsx').then(r => r.status));
    check(dd === 200, 'Kholo also finds bot files outside iCloud (e.g. Documents)');
    { const odir = fs.mkdtempSync(path.join(os.tmpdir(), 'toshi-outside-')), of = path.join(odir, 'C-010_vB_SAM_MOCK.pdf'); fs.writeFileSync(of, '%PDF-1.4');
      await p.evaluate(f => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'investor-desk', message: 'writetest ' + f }) }).then(r => r.text()), of);
      const ws = await p.evaluate(() => fetch('/api/file?agent=investor-desk&path=C-010_vB_SAM_MOCK.pdf').then(r => r.status));
      check(ws === 200, 'Kholo opens a file at the exact place the bot wrote it (any folder)');
      const v4 = path.join(odir, 'Toshi_Group_Salary_Nov2026_DRAFT_v4_06-12-2026.pdf'); fs.writeFileSync(v4, '%PDF-1.4 v4');
      await p.evaluate(f => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'investor-desk', message: 'writetest ' + f }) }).then(r => r.text()), v4);
      const old = await p.evaluate(() => fetch('/api/file?agent=investor-desk&path=Toshi_Group_Salary_Nov2026_DRAFT_v3_06-12-2026.pdf').then(async r => [r.status, await r.text(), r.url]));
      check(old[0] === 200 && old[1].includes('v4') && /was=/.test(old[2]), 'Old version gone (v3) -> Kholo opens the newest version (v4)'); fs.rmSync(odir, { recursive: true, force: true }); }
    // v3.8 phone = Design A: bot list screen -> full-screen chat -> back
    { const mctx = await b.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true }); const mp = await mctx.newPage(); mp.on('pageerror', e => errs.push('phone: ' + e.message));
      await mp.goto(`http://localhost:${PORT}`); await mp.waitForTimeout(1200);
      check(await mp.isVisible('#side .agent[data-id="mr-c"]') && await mp.isHidden('#form'), 'Phone: opens on the bot list');
      await mp.tap('#side .agent[data-id="linkedin-desk"]'); await mp.waitForTimeout(900);
      const hb = await mp.locator('#msgs').boundingBox();
      check(await mp.isHidden('#side') && (await mp.textContent('#hname')) === 'LinkedIn Desk' && hb.height / 664 > 0.7, 'Phone: full-screen chat (>70% for messages)');
      await mp.tap('#moreBtn'); await mp.waitForTimeout(200); check(await mp.isVisible('#liveBtn') && await mp.isVisible('#clear'), 'Phone: ⋯ menu has Live, New chat');
      { const pages = mctx.pages().length; await mp.evaluate(() => openViewer('icloud/linkedin-desk/work/mock.html')); await mp.waitForTimeout(700);
        await mp.tap('#vNew'); await mp.waitForTimeout(400);
        const st = await mp.evaluate(() => [document.getElementById('viewer').classList.contains('vfull'), !document.getElementById('vShare').hidden, document.getElementById('vDl').textContent]);
        check(st[0] && st[1] && /Save/.test(st[2]) && mctx.pages().length === pages, 'Phone: file opens full screen inside the app (no new tab), Save + Share buttons');
        await mp.tap('#vX'); await mp.waitForTimeout(300); check(await mp.isHidden('#viewer'), 'Phone: ✕ closes the file and returns to the chat'); }
      await mp.tap('#backBtn'); await mp.waitForTimeout(500); check(await mp.isVisible('#side'), 'Phone: ‹ back to the list');
      await mp.evaluate(() => localStorage.setItem('layout', 'classic')); await mp.reload(); await mp.waitForTimeout(1200);
      check(await mp.isVisible('#side .agent[data-id="mr-c"]') && await mp.isVisible('#form') && await mp.isVisible('#liveBtn'), 'Classic layout on this device: old look back');
      await mctx.close(); }
    // v3.9 rev C: Claude limit -> continues by itself when it opens
    await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'investor-desk', message: 'limittest' }) }).then(r => r.text()));
    await p.waitForTimeout(5000);
    { const tx = await p.evaluate(() => fetch('/api/chat?agent=investor-desk').then(r => r.json()).then(d => d.messages.map(m => m.text).join('\n')));
      check(/⏸ Claude limit lagi/.test(tx) && /▶ Auto-continue after the Claude limit/.test(tx), 'Claude limit: work continues by itself when the limit opens'); }
    // v3.10 rev H: permission needed = Haan card, not a failed run
    { await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'permfailtest' }) }).then(r => r.text()));
      const pc = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()));
      const lastB = pc.messages.filter(m => m.who === 'bot').pop();
      check(!(pc.fails || []).some(f => /permission/.test(f.reason)) && /🙏 Haan chahiye: Netlify/.test(lastB.text) && pc.pending.length === 1 && /^🙏/.test(pc.pending[0].label), 'Permission needed: Haan card, not a red Run failed');
      await p.evaluate(() => selectChat('mr-c')); await p.waitForTimeout(600); await p.evaluate(() => selectChat('linkedin-desk')); await p.waitForTimeout(1200);
      const card = await p.evaluate(() => { const a = [...document.querySelectorAll('#msgs .ask')].pop(); return a ? [a.textContent, a.querySelectorAll('button').length] : ['', 0]; });
      check(/Netlify/.test(card[0]) && card[1] === 2, 'Haan card shows the stopped step (Haan / Nahi)');
      await p.locator('#msgs .ask .btn.pri').last().click(); await p.waitForTimeout(1800);
      const pc2 = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()));
      check(pc2.messages.some(m => m.who === 'me' && /^Haan, approved/.test(m.text)) && pc2.messages[pc2.messages.length - 1].who !== 'me' || (!pc2.pending.length && pc2.messages.some(m => m.who === 'me' && /^Haan, approved/.test(m.text))), 'Haan continues the stopped step');
      // v3.10 rev K: 'Nahi, skip' asks first; a step only Kapil can do himself is not a Haan card
      await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'permfailtest' }) }).then(r => r.text()));
      await p.evaluate(() => selectChat('mr-c')); await p.waitForTimeout(600); await p.evaluate(() => selectChat('linkedin-desk')); await p.waitForTimeout(1200);
      p.once('dialog', d => d.dismiss()); await p.locator('#msgs .ask .btn', { hasText: 'Nahi, skip' }).last().click(); await p.waitForTimeout(500);
      const kept = await p.locator('#msgs .ask').count();
      p.once('dialog', d => d.accept()); await p.locator('#msgs .ask .btn', { hasText: 'Nahi, skip' }).last().click(); await p.waitForTimeout(1800);
      const pc3 = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()));
      check(kept >= 1 && pc3.messages.some(m => m.who === 'me' && /^❌ Nahi \(Haan card se\)/.test(m.text)), "'Nahi, skip' asks 'Pakka?' first and is labelled as from the Haan card");
      await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'manualtest' }) }).then(r => r.text()));
      const pc4 = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()));
      check(!pc4.pending.length && /👉 Aapka kaam: Supabase SQL Editor/.test(pc4.messages.filter(m => m.who === 'bot').pop().text), 'A step only Kapil can do himself shows as 👉 Aapka kaam, not a Haan card');
      await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: 'haansqltest' }) }).then(r => r.text()));
      const pc5 = await p.evaluate(() => fetch('/api/chat?agent=linkedin-desk').then(r => r.json()));
      check(pc5.pending.length === 1 && /^mcp__\w*[Ss]upabase\w*__execute_sql$/.test(pc5.pending[0].tool) && pc5.pending[0].once === true, 'Haan card for a Supabase write carries the tool (execute_sql), so Haan opens it once');
      await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'linkedin-desk', message: '❌ Nahi (Haan card se): skip' }) }).then(r => r.text()));
      await p.evaluate(() => selectChat('mr-c')); await p.waitForTimeout(600); }
    // v3.10 rev L: agent file update: bot writes a draft + AGENT-UPDATE line, Kapil's Haan makes the APP write the file (old kept in _superseded)
    { const dr = path.join(tmp, 'icloud', 'shared', 'work', 'en-50129.agent-DRAFT.md'), af = path.join(tmp, '.claude', 'agents', 'en-50129.md');
      const NEW = '---\nname: en-50129\ndescription: EN 50129 papers (rulebook v2.0)\nmodel: inherit\n---\nNEW instructions: read the rulebook v2.0 first.\n';
      fs.writeFileSync(dr, NEW);
      const sayA = m => p.evaluate(m => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'mr-c', message: m }) }).then(r => r.text()), m);
      const chatA = () => p.evaluate(() => fetch('/api/chat?agent=mr-c').then(r => r.json()));
      const postA = b => p.evaluate(b => fetch('/api/agentupd', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(async r => ({ s: r.status, j: await r.json() })), b);
      await sayA('agentupdtest'); let d = await chatA(); let u = (d.agentUpds || []).slice(-1)[0];
      check(u && u.status === 'waiting' && u.target === 'en-50129' && !u.hash && /🤖 Agent update \[au:/.test(d.messages.filter(m => m.who === 'bot').pop().text), 'Agent update: AGENT-UPDATE line becomes a waiting Haan card (agent file not touched yet)');
      check(fs.readFileSync(af, 'utf8').includes('OLD instructions'), 'Agent update: nothing changes before Kapil\'s Haan');
      await p.evaluate(() => loadChat()); await p.waitForTimeout(400);
      check(await p.evaluate(() => [...document.querySelectorAll('#msgs .scard button')].some(b => b.textContent === '✅ Haan, lagao')), "Agent update card shows '✅ Haan, lagao' and '📄 Draft dekho'");
      { const bd = await p.evaluate(() => fetch('/api/badge').then(r => r.json())), ib = await p.evaluate(() => fetch('/api/inbox').then(r => r.json()));
        const items = (ib.pending || []).length;
        check(typeof bd.n === 'number' && bd.n >= 1 && bd.n >= items, '🔴 App icon number: counts waiting Haan cards + problems (v3.15 rev E)'); }
      let r = await postA({ agent: 'mr-c', id: u.id, action: 'apply' });
      const sup = path.join(tmp, 'icloud', 'en-50129', '_superseded'); const olds = fs.existsSync(sup) ? fs.readdirSync(sup) : [];
      check(r.s === 200 && fs.readFileSync(af, 'utf8') === NEW && olds.length === 1 && fs.readFileSync(path.join(sup, olds[0]), 'utf8').includes('OLD instructions'), 'Agent update: Haan = app writes the new agent file, old one kept in icloud/<bot>/_superseded');
      r = await postA({ agent: 'mr-c', id: u.id, action: 'apply' }); check(r.s === 409, 'Agent update: the same card cannot be applied twice');
      await sayA('agentupdtest'); d = await chatA(); u = d.agentUpds.slice(-1)[0];
      fs.writeFileSync(dr, NEW + 'changed after the card\n');
      r = await postA({ agent: 'mr-c', id: u.id, action: 'apply' }); check(r.s === 409 && fs.readFileSync(af, 'utf8') === NEW, 'Agent update: a draft changed after the Haan card is refused');
      await sayA('agentupdbad'); d = await chatA();
      check(/⚠️ Agent update ruka: linkedin-desk built-in/.test(d.messages.filter(m => m.who === 'bot').pop().text) && d.agentUpds.length === 2, 'Agent update: built-in bots cannot be changed this way');
    }
    // v3.10 rev F: Claude login: long token used, expired token falls back, login error = red card + stuck run + 🔁, check button
    { const tdir = path.join(tmp, '.toshi'); fs.mkdirSync(tdir, { recursive: true }); const tf = path.join(tdir, 'claude-token');
      const say = (a, m) => p.evaluate(([a, m]) => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: a, message: m }) }).then(r => r.text()), [a, m]);
      const txOf = a => p.evaluate(a => fetch('/api/chat?agent=' + a).then(r => r.json()), a);
      const av = () => p.evaluate(() => fetch('/api/settings').then(r => r.json()).then(s => s.authView));
      fs.writeFileSync(tf, 'sk-ant-oat01-goodtokengoodtoken12345\n');
      await say('investor-desk', 'tokentest');
      check((await txOf('investor-desk')).messages.slice(-1)[0].text === 'token seen no', 'Claude login: bots use the normal login (connectors), token only as backup');
      let v = await av(); check(v.backup && v.daysLeft >= 364 && v.state === 'ok', 'Claude login card: backup token, ~365 din baaki, 🟢');
      await say('investor-desk', 'authfallback');
      check((await txOf('investor-desk')).messages.slice(-1)[0].text === 'fallback ok' && (await av()).loginBad === true && (await av()).state === 'warn', 'Login expired: run continues on the backup token (🟡, not stopped)');
      fs.unlinkSync(tf);
      await api('/api/schedules', { agent: 'investor-desk', times: hhmm((istMin + 720) % 1440), days: [], task: 'authtest' }); /* far from now: never a late / due run during the test */
      await api('/api/schedules', { action: 'run', id: await schedIdOf('authtest') }); await p.waitForTimeout(2500);
      let ac = await txOf('investor-desk'); const lastBot = ac.messages.filter(m => m.who === 'bot').pop(), af = (ac.fails || []).pop();
      check(/^🔴 Run failed \[f:[a-z0-9]+\]: Claude login khatam/.test(lastBot.text) && /claude auth login/.test(lastBot.text) && af && af.status === 'new', 'Login expired: clear red card with the fix (not the raw error)');
      await p.waitForTimeout(1500); ac = await txOf('investor-desk');
      { const after = ac.messages.slice(ac.messages.findIndex(m => m.who === 'me' && /authtest/.test(m.text))); check(!after.some(m => /Auto-retry/.test(m.text)) && !after.some(m => /Claude limit lagi/.test(m.text)), 'Login error: no auto-retry, not treated as a usage limit'); }
      v = await av(); check(v.state === 'bad' && v.method === 'browser' && v.stuck.length === 1 && v.stuck[0].agent === 'investor-desk', 'Claude login card: 🔴, stopped schedule listed');
      await p.evaluate(() => loadSettings()); await p.waitForTimeout(800);
      check(/Login khatam/.test(await p.textContent('#authBox')) && (await p.locator('#authBox .btn.pri', { hasText: 'Sab dobara chalao' }).count()) === 1 && (await p.locator('#authBox #lgStart').count()) === 1, 'Settings shows 🔑 Claude login 🔴 + 🔑 Login karo (phone se) + 🔁 Sab dobara chalao');
      const rs = await api('/api/claudeauth', { action: 'runStuck' }); await p.waitForTimeout(2500);
      check(rs.started === 1 && (await txOf('investor-desk')).messages.some(m => m.who === 'me' && /Login ke baad dobara/.test(m.text)), '🔁 Sab dobara chalao re-runs the stopped schedule');
      const ck = await api('/api/claudeauth', { action: 'check' });
      check(ck.ok && /🟢/.test(ck.msg) && ck.view.state !== 'bad', '🔍 Abhi check karo: login OK turns the card green');
      await api('/api/claudeauth', { action: 'clearStuck' }); v = await av(); check(v.stuck.length === 0, 'Chhodo clears the stopped-runs list');
      const ml = await api('/api/claudeauth', { action: 'mcpList' }); // v3.10 rev I
      check(ml.rows.some(x => x.id === 'mcp__claude_ai_Supabase' && x.ok) && ml.rows.some(x => x.name === 'claude.ai Gmail' && !x.ok) && ml.known.includes('mcp__claude_ai_Supabase'), 'Connectors dobara padho: real Mac list (Supabase found, added to bot Connectors)');
      { // v3.10 rev J: phone login: Mac runs claude auth login, link opens in Mr. C's Live browser; code box only goes to the Mac login
        await p.evaluate(() => { document.getElementById('auto').hidden = false; startPhoneLogin(); }); await p.waitForTimeout(2500);
        const ui = await p.evaluate(() => [!document.getElementById('loginBar').hidden, cur, document.getElementById('auto').hidden, !document.getElementById('livePanel').hidden, document.getElementById('lgTitle').textContent]);
        let ls = await api('/api/claudeauth', { action: 'loginState' });
        check(ui[0] && ui[1] === 'mr-c' && ui[2] && ui[3] && ls.status === 'waiting', '🔑 Login karo (phone se): login starts on the Mac, Mr. C Live opens with the steps');
        const bad = await p.evaluate(() => fetch('/api/claudeauth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'loginCode', code: 'x y' }) }).then(r => r.status));
        await api('/api/claudeauth', { action: 'loginCode', code: 'goodcode' }); await p.waitForTimeout(3000);
        ls = await api('/api/claudeauth', { action: 'loginState' });
        const bar = await p.evaluate(() => document.getElementById('lgTitle').textContent);
        check(bad === 400 && ls.status === 'done' && ls.view.loginBad === false && /🟢/.test(bar), 'Phone login: Authorize/code finishes the login, card turns 🟢');
        await api('/api/claudeauth', { action: 'loginStart' }); const st = await api('/api/claudeauth', { action: 'loginStop' });
        check(st.status === 'idle', 'Login rok do stops the login');
        await p.evaluate(() => { document.getElementById('loginBar').hidden = true; if (liveCtl) document.getElementById('liveCtl').click(); closeLive(); }); }
      await p.evaluate(() => selectChat('mr-c')); await p.waitForTimeout(600); }
    // v3.10 app notifications: real encrypted Web Push to a local test receiver; title = bot name, body = real reply
    { const crypto = require('crypto'), http = require('http'), PUSH = require(path.join(ROOT, 'chat-app', 'push.js'));
      const ua = crypto.createECDH('prime256v1'); ua.generateKeys(); const auth = PUSH.b64u(crypto.randomBytes(16)); const got = [];
      const rcv = http.createServer((q, r) => { const ch = []; q.on('data', c => ch.push(c)); q.on('end', () => { got.push({ h: q.headers, b: Buffer.concat(ch) }); r.writeHead(201); r.end(); }); });
      await new Promise(r => rcv.listen(0, r)); const ep = 'http://localhost:' + rcv.address().port + '/push';
      const sr = await p.evaluate(b => fetch('/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json()), { sub: { endpoint: ep, keys: { p256dh: PUSH.b64u(ua.getPublicKey()), auth } }, device: 'Test phone' });
      await p.evaluate(() => fetch('/api/push/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })); await p.waitForTimeout(1500);
      let ok = false; try { const msg = JSON.parse(PUSH.decryptForTest(ua.getPrivateKey(), auth, got[0].b)); ok = msg.title === 'Mr. C' && /ON for this device/.test(msg.body) && /^vapid t=.+, k=/.test(got[0].h.authorization) && got[0].h['content-encoding'] === 'aes128gcm' && !got[0].h.topic; /* Apple rejects Topic (BadWebPushTopic) */ } catch (e) { console.log('push decrypt failed', e.message); }
      check(sr.ok && ok, 'App notification: encrypted Web Push arrives and decrypts (title = bot name)');
      { const tr = await p.evaluate(() => fetch('/api/push/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(r => r.json()));
        check(tr.results && tr.results[0] && /^201/.test(tr.results[0].code) && tr.results[0].device === 'Test phone', 'Send test shows each device result (201 = accepted)'); }
      await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'suzuki-bot', message: 'push reply check' }) }).then(r => r.text()));
      await p.waitForTimeout(1200); let rep = null; try { rep = JSON.parse(PUSH.decryptForTest(ua.getPrivateKey(), auth, got[got.length - 1].b)); } catch {}
      check(rep && rep.title === 'Suzuki Bot' && /Smoke test reply: push reply check/.test(rep.body) && rep.url.includes('agent=suzuki-bot'), 'Bot reply notification: bot name + reply text, tap opens that bot');
      { const n0 = got.length; await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'suzuki-bot', message: 'quiettest' }) }).then(r => r.text())); await p.waitForTimeout(1000);
        check(got.length === n0, 'Quiet run (🔕 / NO_NEW) sends no phone alert'); }
      await p.evaluate(e => fetch('/api/push/unsubscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: e }) }), ep); rcv.close(); }
    // v3.6 📊 report: bot sends CRM numbers, app builds the graphical report
    await p.evaluate(() => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'investor-desk', message: 'metricstest' }) }).then(r => r.text()));
    const mtx = await p.evaluate(() => fetch('/api/chat?agent=investor-desk').then(r => r.json()).then(d => d.messages.map(m => m.text).join('\n')));
    check(mtx.includes('Metrics saved for the morning report'), 'METRICS+ line saved');
    const rp = await p.evaluate(() => fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'weekly' }) }).then(r => r.json()));
    const rhtml = rp.file ? fs.readFileSync(path.join(tmp, rp.file), 'utf8') : '';
    check(/Follow-ups on time/.test(rhtml) && rhtml.includes('82.5%') && rhtml.includes('58.3%') && rhtml.includes('4 hafton ka trend') && rhtml.includes('Claude login: din baaki'), 'Report HTML: % tiles + weekly trend + Claude login tile');
    if (process.env.REPORT_SHOT) fs.copyFileSync(path.join(tmp, rp.file), process.env.REPORT_SHOT);
    await p.evaluate(() => { document.getElementById('auto').hidden = true; selectChat('linkedin-desk'); }); await p.waitForTimeout(600); await p.evaluate(() => selectChat('mr-c')); await p.waitForTimeout(1200);
    check((await p.textContent('#msgs')).includes('Weekly report') && (await p.locator('#msgs .fchip').count()) >= 1, 'Report note in Mr. C with Kholo chip');
    // v3.5 Mac offline: late run + skipped, ping URL check
    const bad = await p.evaluate(() => fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'hcPing', url: 'https://evil.example/x' }) }).then(r => r.status));
    check(bad === 400, 'Ping URL: only hc-ping.com accepted');
    if (lateTest) {
      const mk = b => p.evaluate(b => fetch('/api/schedules', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }), b);
      await mk({ agent: 'investor-desk', times: hhmm(istMin - 60), days: [], task: 'late check' }); await mk({ agent: 'linkedin-desk', times: hhmm(istMin - 50), days: [], task: 'office timing', late: false });
      await p.waitForTimeout(33000);
      const lr = await p.evaluate(() => Promise.all(['investor-desk', 'linkedin-desk'].map(a => fetch('/api/chat?agent=' + a).then(r => r.json()).then(d => d.messages.map(m => m.text).join('\n')))));
      check(/Late run · .* late, Mac was offline/.test(lr[0]), 'Missed schedule runs late after the Mac was off');
      check(/⏭ Skipped \[s:[a-z0-9]+\]: .*office timing/.test(lr[1]), 'Late chalao OFF: missed schedule skipped with a note');
      const hv = await p.evaluate(() => fetch('/api/settings').then(r => r.json()).then(s => s.hbView));
      check(hv && hv.spans.length >= 1, 'Offline time recorded');
    } else console.log('  (late-run test skipped: just after midnight IST)');
  } catch (e) { check(false, 'Unexpected: ' + e.message); }
  check(errs.length === 0, 'No JavaScript errors' + (errs.length ? ': ' + errs.join(' | ').slice(0, 300) : ''));
  await b.close(); srv.kill(); fs.rmSync(tmp, { recursive: true, force: true }); fs.rmSync(bin, { recursive: true, force: true });
  if (srvErr.trim()) console.log('server stderr:', srvErr.slice(0, 300));
  console.log(fails.length ? `\nSMOKE TEST FAILED (${fails.length}) — do not push.` : '\nSMOKE TEST PASSED');
  process.exit(fails.length ? 1 : 0);
})();
