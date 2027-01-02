#!/bin/bash
# Toshi Bot guard hook v1.1 (02-01-2027)
# v1.1 (Kapil 02-01-2027, app v3.17 rev C): one owner bot per site: TOSHI_NO_WA=1 blocks opening WhatsApp Web (send with scripts/wa.js,
#       fetch via handoff to the WhatsApp Bot); TOSHI_NO_LI=1 blocks linkedin.com (hand off to the LinkedIn bot).
# v1.0 (Kapil 30-12-2026, app v3.17 rev A): AiSensy WhatsApp connector: get_* = allowed; send_message (1-5 numbers) = auto-send when ON,
#       else Haan; send_bulk = Kapil's Haan EVERY time (this run only). No delete tool exists.
# v0.9 (Kapil 16-12-2026): Netlify deploy-site of an EXISTING site runs without a card for the bots Kapil ticked (TOSHI_NETLIFY_DEPLOY=1,
#       never for guests). New site, env vars, names, forms, access, team: the normal Haan card as before.
# v0.8 rev B (Kapil 13-12-2026): Supabase create_project moved from blocked to "Haan every time".
# v0.8: Supabase (Prabhu CRM database): reading (SELECT, list, logs) allowed; SQL that changes data, migrations, edge-function deploys and secrets
#       need Kapil's Haan EVERY time (an earlier "always allow" does not count); pause / restore / branch delete-reset-merge are blocked.
# v0.7: Google Calendar (Kapil 02-12-2026): all bots may create / update events, reminders, RSVPs without a card. Deleting an event still asks.
# v0.6: Zoho Books drafts (Kapil 11-11-2026): bots may create/edit estimates, sales orders, POs, invoices (draft, not sent),
#       contacts and items when TOSHI_ZOHO_DRAFTS=1 (Settings toggle). Payments/expenses ask; deletes blocked; Zoho CRM read-only.
# v0.5: Prabhu ToshiCrm connector tools allowed (Kapil option B: read + create/update; the connector has no delete tool).
# v0.4 rev B: read-only lookups of any connector run without a card (Kapil's explicit yes, 10-11-2026).
# v0.4: TOSHI_AUTOSEND=1 (Kapil's decision 10-11-2026) lets bots send email/WhatsApp/replies without the Haan card.
# Runs before every MCP tool call (PreToolUse).
#  1. Zoho CRM writes: BLOCKED. Zoho Books: drafts allowed (v0.6), deletes blocked, payments/expenses ask.
#  2. Tools Kapil approved with "Haan" in the chat app (env TOSHI_ALLOW): allowed.
#  3. Sends, replies, forwards, deletes, trash, spam, file shares, Apollo writes: ask Kapil.
#  4. Gmail drafts (create/update) and read-only Gmail/Zoho lookups: allowed, no prompt.
# Plain bash 3.2 + grep/sed so it works on a stock Mac (no jq/python needed).

input=$(cat)
tool=$(printf '%s' "$input" | grep -o '"tool_name"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 | sed 's/.*"\([^"]*\)"$/\1/')
t=$(printf '%s' "$tool" | tr '[:upper:]' '[:lower:]')

decide() {
  printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"%s","permissionDecisionReason":"%s"}}\n' "$1" "$2"
  exit 0
}

# 1f. One owner bot per site (v1.1)
case "$t" in
  mcp__playwright__browser_navigate|mcp__playwright__browser_tabs)
    if [ "$TOSHI_NO_WA" = "1" ] && printf '%s' "$input" | grep -Eiq 'whatsapp\.com'; then
      decide deny "WhatsApp Web is only for the WhatsApp Bot (Kapil 02-01-2027). Send: node scripts/wa.js send; fetch / read: node chat-app/handoff.js ${TOSHI_WA_BOT:-<whatsapp-bot>} <what to fetch>"
    fi
    if [ "$TOSHI_NO_LI" = "1" ] && printf '%s' "$input" | grep -Eiq 'linkedin\.com'; then
      decide deny "LinkedIn is only for the LinkedIn bot (Kapil 02-01-2027). Hand it off: node chat-app/handoff.js --list"
    fi
    ;;
esac

# 1e. AiSensy (v1.0)
case "$t" in
  mcp__aisensy__*)
    op="${t##*__}"
    case "$op" in
      get_*) decide allow "AiSensy read (no message sent): $tool";;
      send_message)
        for a in $TOSHI_ALLOW; do [ "$a" = "$tool" ] && decide allow "Approved by Kapil (Haan): $tool"; done
        [ "$TOSHI_AUTOSEND" = "1" ] && decide allow "AiSensy 1-5 numbers, auto-send ON (Kapil 30-12-2026): $tool"
        decide ask "AiSensy WhatsApp send needs Kapil's Haan: $tool";;
      send_bulk)
        for a in $TOSHI_ALLOW_ONCE; do [ "$a" = "$tool" ] && decide allow "Approved by Kapil (Haan, this run): $tool"; done
        decide ask "AiSensy BULK WhatsApp (more than 5 numbers) needs Kapil's Haan every time: $tool";;
      *) decide deny "AiSensy: unknown operation blocked: $tool";;
    esac
    ;;
esac

# 1a. Zoho Books (v0.6): drafts allowed, payments/expenses ask, deletes and everything else blocked
case "$t" in
  *zoho*books*|*zohobooks*)
    op="${t##*__}"
    if printf '%s' "$op" | grep -Eq 'delete|void|remove|delink|merge'; then
      decide deny "Toshi rule book: deleting in Zoho Books is blocked: $tool"
    fi
    if printf '%s' "$op" | grep -Eq 'create|update|upsert|convert|post|add|insert|approve|submit|mark|email|send'; then
      for a in $TOSHI_ALLOW; do [ "$a" = "$tool" ] && decide allow "Approved by Kapil (Haan): $tool"; done
      if [ "$TOSHI_ZOHO_DRAFTS" != "1" ]; then
        decide deny "Zoho Books drafts are switched OFF in Toshi Bot Settings. Blocked: $tool"
      fi
      if printf '%s' "$op" | grep -Eq '^(create|update)_(estimate|sales_order|purchase_order|invoice|contact|item)$'; then
        if printf '%s' "$input" | grep -Eiq '"(send|send_email|is_email|mark_as_sent|status)"[[:space:]]*:[[:space:]]*(true|"true"|"sent")'; then
          decide ask "Zoho Books: sending/marking the document as sent needs Kapil's Haan: $tool"
        fi
        decide allow "Zoho Books draft (Kapil 11-11-2026): $tool"
      fi
      if printf '%s' "$op" | grep -Eq 'payment|expense'; then
        decide ask "Zoho Books payment/expense needs Kapil's Haan: $tool"
      fi
      decide deny "Toshi rule book: in Zoho Books bots may only make drafts (estimate, sales order, PO, invoice, contact, item). Blocked: $tool"
    fi
    ;;
esac

# 1b. Zoho CRM writes: never
case "$t" in
  *zoho*)
    if printf '%s' "$t" | grep -Eq 'create|update|delete|upsert|convert|post|add|delink|insert|remove|merge'; then
      decide deny "Toshi rule book: Zoho CRM is read-only (use ToshiCrm). Blocked: $tool"
    fi
    ;;
esac

# 1d. Netlify (v0.9): deploy of an existing site (siteId given) = allowed for ticked bots; everything else = normal card
case "$t" in
  *netlify*__netlify-deploy-services-updater)
    if [ "$TOSHI_NETLIFY_DEPLOY" = "1" ] && printf '%s' "$input" | grep -Eq '"operation"[[:space:]]*:[[:space:]]*"deploy-site"' && printf '%s' "$input" | grep -Eq '"siteId"[[:space:]]*:[[:space:]]*"[A-Za-z0-9-]{6,}"'; then
      decide allow "Netlify deploy allowed for this bot (Kapil 16-12-2026): $tool"
    fi
    ;;
esac

# 1c. Supabase (v0.8): read = allowed; change = Haan for this run only (TOSHI_ALLOW_ONCE); project / branch admin = blocked
case "$t" in
  *supabase*)
    op="${t##*__}"
    case "$op" in
      pause_project|restore_project|delete_branch|reset_branch|merge_branch|rebase_branch|create_branch|delete_notebook|delete_feedback)
        decide deny "Toshi rule book: Supabase $op is blocked for bots (Kapil does it himself in Supabase): $tool";;
      execute_sql|apply_migration|deploy_edge_function|create_edge_function_secret|run_notebook|create_project)
        q=$(printf '%s' "$input" | grep -o '"query"[[:space:]]*:[[:space:]]*"[^"]*' | head -1)
        if [ "$op" = "execute_sql" ] && [ -n "$q" ] && ! printf '%s' "$q" | grep -Eiq '(^|[^a-z_])(insert|update|delete|drop|truncate|alter|create|grant|revoke|replace|comment|vacuum|call|do|copy|merge|set|reindex|cluster|lock|refresh|security|owner)([^a-z_]|$)'; then
          decide allow "Supabase read-only SQL (SELECT) allowed: $tool"
        fi
        for a in $TOSHI_ALLOW_ONCE; do [ "$a" = "$tool" ] && decide allow "Approved by Kapil (Haan, this run): $tool"; done
        decide ask "Supabase change (SQL write / migration / deploy / secret) needs Kapil's Haan every time: $tool";;
    esac
    ;;
esac

# 2. Approved by Kapil in the chat app for this one run
for a in $TOSHI_ALLOW; do
  [ "$a" = "$tool" ] && decide allow "Approved by Kapil (Haan): $tool"
done

# 2a. Auto-send ON for this bot: sends go out directly (deletes, trash, spam, file shares still ask)
if [ "$TOSHI_AUTOSEND" = "1" ]; then
  if printf '%s' "$t" | grep -Eq 'send|reply|forward' && ! printf '%s' "$t" | grep -Eq 'trash|delete|spam|share_file'; then
    decide allow "Auto-send ON (Kapil 10-11-2026): $tool"
  fi
  case "$t" in *playwright__*) exit 0;; esac
fi

# 2b. WhatsApp-type agents (TOSHI_STRICT_SEND=1): a browser "send" (Enter, submit, Send button) needs Kapil's Haan
if [ "$TOSHI_STRICT_SEND" = "1" ]; then
  case "$t" in
    *playwright__browser_press_key*)
      printf '%s' "$input" | grep -Eiq '"key"[[:space:]]*:[[:space:]]*"(enter|numpadenter)"' && decide ask "WhatsApp send needs Kapil's Haan ($tool)";;
    *playwright__browser_type*|*playwright__browser_fill_form*)
      printf '%s' "$input" | grep -Eiq '"submit"[[:space:]]*:[[:space:]]*true' && decide ask "WhatsApp send needs Kapil's Haan ($tool)";;
    *playwright__browser_click*)
      printf '%s' "$input" | grep -Eiq '"element"[[:space:]]*:[[:space:]]*"[^"]*send' && decide ask "WhatsApp send needs Kapil's Haan ($tool)";;
  esac
fi

# 2c. Prabhu ToshiCrm (in-house CRM): all connector tools allowed (no delete tool exists in it)
case "$t" in
  mcp__toshicrm__*) decide allow "ToshiCrm (option B, Kapil 10-11-2026): $tool";;
esac

# 3. Outgoing or destructive: ask Kapil
if printf '%s' "$t" | grep -Eq 'send|reply|forward|trash|delete|spam|share_file'; then
  decide ask "Toshi rule book: outgoing or destructive action, Kapil must approve: $tool"
fi
case "$t" in
  *apollo*)
    if printf '%s' "$t" | grep -Eq 'create|update|add|remove|approve|purchase|merge'; then
      decide ask "Toshi rule book: Apollo write, Kapil must approve: $tool"
    fi
    ;;
esac

# 3b. Google Calendar events and reminders: allowed for all bots (v0.7). Delete was already sent to "ask" above.
case "$t" in
  *calendar*)
    op="${t##*__}"
    if printf '%s' "$op" | grep -Eq '^(create_event|update_event|respond_to_event|suggest_time|quick_add|create_reminder)'; then
      decide allow "Kapil 02-12-2026: Calendar events/reminders allowed for all bots: $tool"
    fi
    ;;
esac

# 4. Drafts and read-only lookups: allowed without a prompt
case "$t" in
  *gmail*)
    if printf '%s' "$t" | grep -Eq 'create_draft|update_draft|get_draft|list_drafts|search|get_|list_'; then
      decide allow "Toshi rule book: Gmail drafts and reading are allowed: $tool"
    fi
    ;;
  *zoho*)
    if printf '%s' "$t" | grep -Eq 'get|list|search|query|fetch'; then
      decide allow "Toshi rule book: Zoho read-only lookup: $tool"
    fi
    ;;
esac


# 5. Read-only lookups of any connector (Google Drive/Sheets/Docs/Calendar, Apollo search, ...): no card (Kapil 10-11-2026)
case "$t" in
  mcp__*)
    op="${t##*__}"
    if printf '%s' "$op" | grep -Eq '^(search|get|list|read|fetch|download|query|find|lookup|describe)' && ! printf '%s' "$op" | grep -Eq 'create|update|delete|send|write|remove|add|share|trash|upsert|purchase'; then
      decide allow "Read-only lookup: $tool"
    fi
    ;;
esac

exit 0
