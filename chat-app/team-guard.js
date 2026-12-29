// Toshi Bot team-guard hook v1.0 (29-12-2026, app v3.16 rev A: Kapil GO — 👔 team member bots for department heads)
// Loaded only for runs of a TEAM bot (claude --settings <team-hook-settings.json>, env TOSHI_TEAM=1). Runs before EVERY tool.
//  - Files (Read / Write / Edit / Glob / Grep / NotebookEdit): only inside this bot's own folder icloud/<bot>/ (TOSHI_TEAM_DIR).
//    Reading RULEBOOK.md / CLAUDE.md / STYLE.md is fine. Other bots' folders, Kapil's files, app code: blocked.
//  - Bash: blocked (a department bot works through its browser, CRM and Zoho tools).
//  - Connectors: only the bot's own browser (playwright), Prabhu ToshiCrm READ, Zoho Books (guard.sh: drafts only).
//    Kapil's Google / Gmail / Calendar / Supabase / Apollo / Netlify connectors: blocked.
//  - A tool Kapil himself approved with Haan for this run (TOSHI_ALLOW) passes (his decision).
// Deny wins over guard.sh; this hook never says "allow", so guard.sh still asks for sends.
const fs = require('fs'), path = require('path');
if (process.env.TOSHI_TEAM !== '1') process.exit(0);
let raw = '';
process.stdin.on('data', d => raw += d).on('end', () => {
  let j = {}; try { j = JSON.parse(raw); } catch (_) { return deny('could not read the tool request.'); }
  const tool = String(j.tool_name || ''), inp = j.tool_input || {};
  if ((process.env.TOSHI_ALLOW || '').split(/\s+/).includes(tool)) process.exit(0);
  const m = /^mcp__(.+?)__(.+)$/.exec(tool);
  if (m) {
    const srv = m[1].toLowerCase(), op = m[2].toLowerCase();
    if (srv === 'playwright') process.exit(0);
    if (srv === 'toshicrm') { if (/^(get|search|list|read|find|lookup|describe|count)/.test(op) && !/create|update|add|delete|remove|upsert|set|mark|log|send|queue/.test(op)) process.exit(0); return deny('Prabhu CRM is read-only for team bots: ' + tool); }
    if (/zoho_?books/.test(srv)) process.exit(0); // guard.sh: drafts only, deletes blocked, payments ask Kapil
    return deny('this connector is Kapil\'s own account (not for team bots): ' + tool + '. Use this bot\'s browser (your own Gmail / WhatsApp).');
  }
  if (tool === 'Bash' || tool === 'BashOutput' || tool === 'KillShell') return deny('Bash is not available in team bots. Ask Kapil if a script is needed.');
  if (/^(Read|Write|Edit|MultiEdit|NotebookEdit|Glob|Grep)$/.test(tool)) {
    const p = inp.file_path || inp.notebook_path || inp.path || '';
    const cwd = j.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();
    if (!p && /^(Glob|Grep)$/.test(tool)) return deny('give the folder: path must be inside ' + rel(cwd) + '.');
    const abs = real(path.resolve(cwd, String(p))), dir = real(process.env.TOSHI_TEAM_DIR || '/nonexistent-team-dir');
    if (abs === dir || abs.startsWith(dir + path.sep)) process.exit(0);
    if (tool === 'Read' && ['RULEBOOK.md', 'CLAUDE.md'].map(f => real(path.join(cwd, f))).includes(abs)) process.exit(0);
    return deny('files only inside this bot\'s own folder (' + rel(cwd) + '): ' + p);
  }
  process.exit(0); // WebFetch, WebSearch, TodoWrite … fine
  function rel(cwd) { return path.relative(cwd, process.env.TOSHI_TEAM_DIR || '') || 'icloud/<bot>'; }
});
function real(p) { // resolve links (icloud/ is a link to iCloud Drive); a new file: resolve its nearest existing parent
  let cur = p, rest = '';
  for (let i = 0; i < 40; i++) { try { return path.join(fs.realpathSync(cur), rest); } catch (_) { const up = path.dirname(cur); if (up === cur) return p; rest = path.join(path.basename(cur), rest); cur = up; } }
  return p;
}
function deny(why) {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: 'Team bot (Toshi rule, Kapil 29-12-2026): ' + why } }) + '\n');
  process.exit(0);
}
