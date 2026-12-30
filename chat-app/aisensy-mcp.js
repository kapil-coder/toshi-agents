#!/usr/bin/env node
// Toshi Bot · AiSensy WhatsApp connector (MCP server) v1.0 rev A (30-12-2026, app v3.17 rev A — Kapil GO)
// Sends Meta-approved WhatsApp templates through AiSensy "API campaigns" (company WhatsApp Business API number,
// NOT Kapil's own WhatsApp). Tools: send_message (1-5 numbers), send_bulk (more; guard.sh asks Kapil's Haan every time),
// get_log, get_status. No delete tool. Every send is logged to <store>/aisensy-log.jsonl (never the key).
// API key: macOS Keychain item "aisensy-api" (Toshi Bot → Settings → 💚 AiSensy, or scripts/aisensy-key.sh). Never in git.
// API format (AiSensy docs): POST https://backend.aisensy.com/campaign/t1/api/v2
//   { apiKey, campaignName, destination, userName, templateParams[], source, media{url, filename}, tags[] }
'use strict';
const https = require('https'), fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');

const API = process.env.AISENSY_URL || 'https://backend.aisensy.com/campaign/t1/api/v2';
const MAX_SINGLE = 5, MAX_BULK = 500;
const LOG = path.join(process.env.TOSHI_STORE || path.join(os.homedir(), '.toshi-agents'), 'aisensy-log.jsonl');
function key() {
  if (process.env.AISENSY_KEY) return process.env.AISENSY_KEY;
  try { return execFileSync('security', ['find-generic-password', '-s', 'aisensy-api', '-w'], { encoding: 'utf8' }).trim(); } catch { return ''; }
}
const ist = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().replace('T', ' ').slice(0, 16).split(' ').map((x, i) => i ? x : x.split('-').reverse().join('-')).join(' ');
function log(row) { try { fs.mkdirSync(path.dirname(LOG), { recursive: true }); fs.appendFileSync(LOG, JSON.stringify({ at: ist(), agent: process.env.TOSHI_AGENT || '', ...row }) + '\n'); } catch (_) {} }
// Indian numbers: 10 digits -> 91 + number; otherwise country code + number (11-15 digits)
function phone(p) { let d = String(p || '').replace(/\D/g, ''); if (d.length === 11 && d[0] === '0') d = d.slice(1); if (d.length === 10) d = '91' + d; return /^\d{11,15}$/.test(d) ? d : ''; }

function post(body) {
  return new Promise(resolve => {
    const u = new URL(API), lib = u.protocol === 'http:' ? require('http') : https, data = JSON.stringify(body);
    const req = lib.request(u, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } }, res => {
      let d = ''; res.on('data', c => d += c);
      res.on('end', () => resolve({ code: res.statusCode, text: String(d).replace(body.apiKey || '\u0000', '***').slice(0, 300) }));
    });
    req.on('error', e => resolve({ code: 0, text: e.message })); req.setTimeout(25000, () => req.destroy(new Error('AiSensy timeout')));
    req.end(data);
  });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function sendAll(a, list, kind) {
  const k = key(); if (!k) throw new Error('AiSensy API key not set. Kapil: Toshi Bot → Settings → 💚 AiSensy → paste key → Save & test.');
  const camp = String(a.campaign_name || '').trim(); if (!camp) throw new Error('campaign_name needed (the AiSensy API campaign name, exactly as in AiSensy → Campaigns → API).');
  const out = { campaign: camp, sent: 0, failed: 0, skipped: [], results: [] };
  for (const r of list) {
    const to = phone(r.phone); if (!to) { out.skipped.push(String(r.phone)); continue; }
    const name = String(r.name || a.user_name || 'Customer').slice(0, 60);
    const params = (Array.isArray(r.params) ? r.params : Array.isArray(a.template_params) ? a.template_params : []).map(x => String(x).replace(/\{\{\s*name\s*\}\}/gi, name));
    const body = { apiKey: k, campaignName: camp, destination: to, userName: name, templateParams: params, source: 'Toshi Bot' };
    if (a.media_url) body.media = { url: String(a.media_url), filename: String(a.media_filename || 'Brochure.pdf') };
    if (Array.isArray(a.tags) && a.tags.length) body.tags = a.tags.map(String).slice(0, 10);
    const res = await post(body), ok = res.code >= 200 && res.code < 300 && !/"success"\s*:\s*(false|"false")/i.test(res.text);
    ok ? out.sent++ : out.failed++;
    out.results.push({ to, ok, code: res.code, reply: res.text.slice(0, 160) });
    if (list.length > 1) await sleep(Number(process.env.AISENSY_GAP_MS || 400));
  }
  log({ kind, campaign: camp, count: list.length, sent: out.sent, failed: out.failed, skipped: out.skipped.length, to: out.results.slice(0, 20).map(x => x.to.slice(0, 4) + '…' + x.to.slice(-3)) });
  out.next = out.sent ? 'Now add a short note in Prabhu ToshiCrm for these contacts (Kapil 30-12-2026): "AiSensy ' + camp + ' sent ' + ist().slice(0, 10) + '". Then report sent / failed / skipped to Kapil.' : 'Nothing was sent: report the AiSensy reply to Kapil.';
  return out;
}

// ---------- tools ----------
const T = {};
const tool = (name, description, props, required, run) => { T[name] = { description, inputSchema: { type: 'object', properties: props, required: required || [] }, run }; };
const s = d => ({ type: 'string', description: d });
const common = { campaign_name: s('AiSensy API campaign name, exactly as in AiSensy → Campaigns → API (it must be Live)'),
  template_params: { type: 'array', items: { type: 'string' }, description: 'Values for the template variables {{1}}, {{2}}… in order (count must match the template). "{{name}}" is replaced by each person\'s name.' },
  media_url: s('Optional public link of a PDF / image (e.g. the brochure) if the template has a media header'), media_filename: s('Optional file name shown in WhatsApp, e.g. Toshi-Brochure.pdf'),
  tags: { type: 'array', items: { type: 'string' }, description: 'Optional AiSensy contact tags, e.g. ["Expo 2026"]' } };
tool('send_message', 'Send an approved WhatsApp template via AiSensy to 1-5 numbers (company API number). Only when Kapil asked for this send. For more than 5 numbers use send_bulk.',
  { ...common, destinations: { type: 'array', items: { type: 'string' }, description: '1-5 phone numbers (10-digit Indian or with country code)' }, user_name: s('Person\'s name (for AiSensy contact)') }, ['campaign_name', 'destinations'],
  a => { const d = Array.isArray(a.destinations) ? a.destinations : []; if (!d.length || d.length > MAX_SINGLE) throw new Error('send_message takes 1-' + MAX_SINGLE + ' numbers. For more use send_bulk (Kapil\'s Haan every time).'); return sendAll(a, d.map(p => ({ phone: p, name: a.user_name })), 'single'); });
tool('send_bulk', 'Send an approved WhatsApp template via AiSensy to a list (up to 500). Kapil\'s Haan card appears every time; show him the count, template and message first.',
  { ...common, recipients: { type: 'array', items: { type: 'object', properties: { phone: s('Phone'), name: s('Name'), params: { type: 'array', items: { type: 'string' } } }, required: ['phone'] }, description: 'People: phone, name, optional own params' } }, ['campaign_name', 'recipients'],
  a => { const r = Array.isArray(a.recipients) ? a.recipients : []; if (!r.length || r.length > MAX_BULK) throw new Error('send_bulk takes 1-' + MAX_BULK + ' recipients.'); return sendAll(a, r, 'bulk'); });
tool('get_log', 'Recent AiSensy sends from Toshi Bot (time IST, bot, campaign, sent / failed).', { limit: { type: 'number', description: 'Rows (default 20)' } }, [],
  a => { try { return fs.readFileSync(LOG, 'utf8').trim().split('\n').filter(Boolean).slice(-Math.max(1, Math.min(200, Number(a.limit) || 20))).map(l => JSON.parse(l)); } catch { return []; } });
tool('get_status', 'Is the AiSensy key saved? (no message is sent)', {}, [], async () => ({ key_saved: !!key(), api: API.replace(/^https?:\/\//, '').split('/')[0] }));

// ---------- self-test (no message is sent): node chat-app/aisensy-mcp.js --test ----------
// Posts to a campaign name that does not exist: AiSensy answers whether the KEY is accepted, nothing is delivered.
if (process.argv.includes('--test')) {
  (async () => {
    const k = key(); if (!k) { console.log('❌ AiSensy key not saved yet.'); process.exit(1); }
    const r = await post({ apiKey: k, campaignName: '__toshi_key_test_no_send__', destination: '910000000000', userName: 'Test', templateParams: [] });
    const bad = r.code === 401 || r.code === 403 || /invalid\s*(api)?\s*key|unauthori[sz]ed|api ?key/i.test(r.text) && !/campaign/i.test(r.text);
    console.log(r.code === 0 ? '❌ AiSensy not reachable: ' + r.text : bad ? '❌ Key not accepted (' + r.code + '): ' + r.text : '✓ AiSensy reached, key accepted (test campaign does not exist, so nothing was sent). Reply ' + r.code + ': ' + r.text.slice(0, 160));
    process.exit(r.code === 0 || bad ? 1 : 0);
  })();
} else {
  let buf = '';
  const send = o => process.stdout.write(JSON.stringify(o) + '\n');
  process.stdin.on('data', d => {
    buf += d; let i;
    while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (line) handle(line); }
  });
  async function handle(line) {
    let m; try { m = JSON.parse(line); } catch { return; }
    if (m.method === 'initialize') return send({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: (m.params && m.params.protocolVersion) || '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'aisensy', version: '1.0.0' } } });
    if (m.method === 'tools/list') return send({ jsonrpc: '2.0', id: m.id, result: { tools: Object.entries(T).map(([name, t]) => ({ name, description: t.description, inputSchema: t.inputSchema })) } });
    if (m.method === 'tools/call') {
      const t = T[m.params && m.params.name];
      if (!t) return send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: 'Unknown tool' }], isError: true } });
      try { const r = await t.run((m.params && m.params.arguments) || {}); return send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: JSON.stringify(r).slice(0, 60000) }] } }); }
      catch (e) { return send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: 'Error: ' + e.message }], isError: true } }); }
    }
    if (m.id !== undefined && m.method) send({ jsonrpc: '2.0', id: m.id, result: {} });
  }
}
