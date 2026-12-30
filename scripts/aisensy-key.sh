#!/bin/bash
# Toshi Bot: save the AiSensy API key in macOS Keychain (v1.0 rev A, 30-12-2026, app v3.17 rev A)
# Long keys: the key is read from the CLIPBOARD (no paste into Terminal, so no "too long" error and nothing in the shell history).
# Stored only in Keychain (item "aisensy-api"), never in files or git. The clipboard is cleared after saving.
# Easier way: Toshi Bot → Settings → 💚 AiSensy → paste key → Save & test.
echo "1) AiSensy panel → API Key → COPY the key (do NOT paste it here)."
printf "2) Key copy ho gayi? Press Enter… "
read -r _
KEY=$(pbpaste | tr -d '[:space:]')
if [ ${#KEY} -lt 20 ]; then echo "❌ Clipboard mein key nahi mili (${#KEY} characters). Key copy karke dobara chalayein. Nothing saved."; unset KEY; exit 1; fi
if security add-generic-password -U -s aisensy-api -a toshibot -w "$KEY"; then echo "✓ Saved in Keychain (${#KEY} characters)"; else echo "❌ Could not save to Keychain."; unset KEY; exit 1; fi
unset KEY
printf '' | pbcopy   # clear the clipboard so the key does not stay there
echo "Testing (no message is sent)…"
node "$(dirname "$0")/../chat-app/aisensy-mcp.js" --test
