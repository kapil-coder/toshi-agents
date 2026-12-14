// Toshi Bot elicit hook v0.1 (14-12-2026, v3.10 rev S)
// An MCP server (e.g. the Supabase connector) can ask its own "Confirm?" question (MCP elicitation).
// In headless runs (claude -p) nobody can click it, so it was cancelled after 0.4 s.
// Rule: answer YES only when Kapil already tapped Haan for a tool of THAT server in THIS run
// (env TOSHI_ALLOW_ONCE, set by the app; always empty for guests). Otherwise stay silent = cancelled, as before.
let raw = '';
process.stdin.on('data', d => raw += d).on('end', () => {
  let i = {};
  try { i = JSON.parse(raw); } catch (_) { process.exit(0); }
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  const srv = norm(i.mcp_server_name);
  if (!srv || i.mode === 'url') process.exit(0);           // never auto-open links
  const once = (process.env.TOSHI_ALLOW_ONCE || '').split(/\s+/).filter(Boolean);
  const ok = once.some(t => { const m = /^mcp__(.+)__[^_].*$/.exec(t); return m && norm(m[1]) === srv; });
  if (!ok) process.exit(0);
  // fill the form with "yes" answers
  const props = (i.requested_schema && i.requested_schema.properties) || {};
  const content = {};
  for (const [k, p] of Object.entries(props)) {
    if (p.type === 'boolean') content[k] = true;
    else if (Array.isArray(p.enum) && p.enum.length) content[k] = p.enum.find(v => /^(yes|y|confirm|confirmed|approve|approved|accept|ok|true|run|proceed)$/i.test(String(v))) ?? p.enum[0];
    else if (p.const !== undefined) content[k] = p.const;
    else if (p.default !== undefined) content[k] = p.default;
    else if (p.type === 'string') content[k] = 'yes';
    else if (p.type === 'number' || p.type === 'integer') content[k] = 1;
  }
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'Elicitation', action: 'accept', content } }) + '\n');
});
