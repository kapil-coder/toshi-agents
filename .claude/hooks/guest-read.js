// Toshi Bot guest-read hook v0.3 (25-12-2026, v3.15 rev C: Kapil GO — TOSHI_GUEST_WRITE=edit: guest may add / edit / move files inside the listed folders;
//   'delete' = move to the folder's _superseded sub-folder (undoable); Drive trash, share and permission changes stay blocked)
// v0.2 (24-12-2026, v3.15 rev A): TOSHI_GUEST_WRITE=sheets = Sheets cells / rows only
// was v0.1 (15-12-2026, v3.10 rev T)
// Guest runs only (env TOSHI_GUEST=1, set by the app). Kapil's own runs: this hook does nothing.
// Kapil decided (15-12-2026): a guest may READ Google Drive / Sheets / Docs / Slides, but ONLY inside the
// folders / files Kapil listed for that guest (TOSHI_GUEST_ROOTS). Every write, share, delete, send = blocked.
//  PreToolUse : deny anything that is not a listed read tool, a Drive search not locked to a listed folder,
//               or a file id that is not a listed root or a file found by a locked search.
//  PostToolUse: after a locked Drive search, remember the ids it returned (TOSHI_GUEST_SEEN), so they can be opened.
const fs = require('fs');
if (!process.env.TOSHI_GUEST) process.exit(0);
let raw = '';
process.stdin.on('data', d => raw += d).on('end', () => {
  let j = {}; try { j = JSON.parse(raw); } catch (_) { return deny('Guest run: could not read the tool request.'); }
  const ev = j.hook_event_name || 'PreToolUse', tool = String(j.tool_name || ''), inp = j.tool_input || {};
  const m = /^mcp__(.+?)__(.+)$/.exec(tool);
  if (!m) process.exit(0); // not a connector (files / bash are limited by the app itself)
  const srv = m[1].toLowerCase(), op = m[2];
  const svc = /google_?drive/.test(srv) ? 'drive' : /google_?sheets/.test(srv) ? 'sheets' : /google_?docs/.test(srv) ? 'docs' : /google_?slides/.test(srv) ? 'slides' : '';
  const OPS = { drive: ['search_files', 'get_file_metadata', 'read_file_content', 'download_file_content'], sheets: ['get_values', 'get_spreadsheet'], docs: ['read_doc'], slides: ['read_presentation', 'read_slide_page', 'read_slide_page_thumbnail'] };
  const tools = (process.env.TOSHI_GUEST_TOOLS || '').split(/\s+/).filter(Boolean);
  const roots = (process.env.TOSHI_GUEST_ROOTS || '').split(/\s+/).filter(Boolean);
  const seenFile = process.env.TOSHI_GUEST_SEEN || '';
  let seen = {}; try { seen = JSON.parse(fs.readFileSync(seenFile, 'utf8')) || {}; } catch (_) {}
  const allowed = new Set(roots); roots.forEach(r => (seen[r] || []).forEach(x => allowed.add(x)));
  const rootOf = id => roots.includes(id) ? id : roots.find(r => (seen[r] || []).includes(id));
  const log = (ok, what) => { try { if (process.env.TOSHI_GUEST_LOG) fs.appendFileSync(process.env.TOSHI_GUEST_LOG, JSON.stringify({ at: new Date().toISOString(), guest: process.env.TOSHI_GUEST_NAME || '', agent: process.env.TOSHI_AGENT || '', tool, what: String(what).slice(0, 300), ok }) + '\n'); } catch (_) {} };
  function deny(why) { if (ev === 'PreToolUse') process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: 'Guest run (Toshi rule, Kapil 15-12-2026): ' + why } }) + '\n'); process.exit(0); }
  // Drive search must start with  'ID' in ancestors  or  parentId = 'ID'  (ID listed / found), optionally  and ( ... )  closing at the very end
  function lockedTo(q) {
    q = String(q || '').trim();
    const lm = /^(?:'([A-Za-z0-9_-]+)'\s+in\s+ancestors|parentId\s*=\s*'([A-Za-z0-9_-]+)')/i.exec(q);
    if (!lm) return '';
    const id = lm[1] || lm[2]; if (!allowed.has(id)) return '';
    const rest = q.slice(lm[0].length).trim(); if (!rest) return id;
    const am = /^and\s*\(/i.exec(rest); if (!am) return '';
    let d = 0, inQ = false;
    for (let i = am[0].length - 1; i < rest.length; i++) {
      const c = rest[i];
      if (inQ) { if (c === '\\') i++; else if (c === "'") inQ = false; continue; }
      if (c === "'") inQ = true; else if (c === '(') d++; else if (c === ')') { d--; if (d === 0) return i === rest.length - 1 ? id : ''; }
    }
    return '';
  }
  if (ev === 'PostToolUse') {
    if (svc === 'drive' && (op === 'create_file' || op === 'copy_file')) { // v0.3: a file the guest made inside a listed folder may be opened / edited later
      const par = inp.parentId || '', root = par ? rootOf(par) : rootOf(inp.fileId || ''); if (!root) process.exit(0);
      const m2 = /\\*"id\\*"\s*:\s*\\*"([A-Za-z0-9_-]{10,})/.exec(JSON.stringify(j.tool_response || '')); if (!m2) process.exit(0);
      seen[root] = [...new Set([...(seen[root] || []), m2[1]])].slice(-20000);
      try { fs.writeFileSync(seenFile + '.tmp', JSON.stringify(seen)); fs.renameSync(seenFile + '.tmp', seenFile); } catch (_) {}
      process.exit(0);
    }
    if (svc !== 'drive' || op !== 'search_files') process.exit(0);
    const id = lockedTo(inp.query), root = id && rootOf(id); if (!root) process.exit(0);
    const s = JSON.stringify(j.tool_response || ''), re = /\\*"id\\*"\s*:\s*\\*"([A-Za-z0-9_-]{10,})/g; let x; const add = new Set(seen[root] || []);
    while ((x = re.exec(s))) add.add(x[1]);
    seen[root] = [...add].slice(-20000);
    try { fs.writeFileSync(seenFile + '.tmp', JSON.stringify(seen)); fs.renameSync(seenFile + '.tmp', seenFile); } catch (_) {}
    process.exit(0);
  }
  if (!svc || !tools.includes(svc)) { log(false, 'connector not allowed'); return deny('this connector is not allowed for a guest (' + tool + '). Kapil must ask for this.'); }
  const WMODE = (process.env.TOSHI_GUEST_WRITE || '').trim(); // '' | 'sheets' | 'edit'
  const WRITE = WMODE === 'edit'
    ? { sheets: ['update_values', 'append_values', 'update_formulas', 'insert_dimension', 'batch_clear_values', 'update_spreadsheet', 'copy_sheet_to_another_spreadsheet'], docs: ['update_doc'], slides: ['update_presentation'], drive: ['create_file', 'update_file', 'copy_file'] }
    : WMODE === 'sheets' ? { sheets: ['update_values', 'append_values', 'update_formulas', 'insert_dimension'] } : {};
  const canWrite = (WRITE[svc] || []).includes(op);
  if (canWrite && svc === 'drive' && op === 'create_file' && !inp.parentId) { log(false, 'create without folder'); return deny('a new file must go inside the shared folder: set parentId to ' + (roots[0] || 'the folder id') + ' (or a folder inside it).'); }
  if (canWrite && svc === 'drive' && op === 'update_file' && ['writersCanShare', 'inheritedPermissionsDisabled', 'downloadRestriction', 'readOnly'].some(k => k in inp)) { log(false, 'permission change'); return deny('sharing / permission / lock changes are Kapil only.'); }
  if (!OPS[svc].includes(op) && !canWrite) { log(false, 'not allowed'); return deny(op === 'trash_file' && WMODE === 'edit' ? "delete is not allowed; to remove a file MOVE it (update_file parentId) into the '_superseded' folder inside the shared folder (create it there if missing). Real delete = Kapil only." : (WMODE ? 'this change is not allowed for a guest; ' : 'only reading is allowed for a guest; ') + op + ' is blocked.'); }
  if (op === 'search_files') {
    if (lockedTo(inp.query)) { log(true, inp.query); process.exit(0); }
    log(false, inp.query);
    return deny("Drive search must be locked to Kapil's project folder: start the query with '" + (roots[0] || 'FOLDER_ID') + "' in ancestors and ( ...your terms... ). Allowed folders / files: " + roots.join(', '));
  }
  const ids = Object.entries(inp).filter(([k, v]) => /id$/i.test(k) && !/^(pageObjectId|objectId|revisionId)$/i.test(k) && typeof v === 'string').map(([, v]) => v);
  if (!ids.length) { log(false, 'no file id'); return deny('a file id is needed.'); }
  const bad = ids.filter(v => !allowed.has(v));
  if (bad.length) { log(false, bad.join(',')); return deny('file ' + bad[0] + ' is outside the folders Kapil shared for guests. Find files with a Drive search locked to the project folder first.'); }
  if (canWrite) { try { if (process.env.TOSHI_GUEST_LOG) fs.appendFileSync(process.env.TOSHI_GUEST_LOG, JSON.stringify({ at: new Date().toISOString(), guest: process.env.TOSHI_GUEST_NAME || '', agent: process.env.TOSHI_AGENT || '', ok: true, write: true, tool, what: (svc === 'sheets' && /values|formulas/.test(op) ? '' : op + ' ') + ids.join(',') + (inp.range ? ' ' + inp.range : '') + (inp.title ? ' "' + String(inp.title).slice(0, 60) + '"' : '') }) + '\n'); } catch (_) {} process.exit(0); }
  log(true, ids.join(',')); process.exit(0);
});
