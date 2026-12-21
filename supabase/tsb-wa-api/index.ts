// tsb-wa-api v1.0 (Kapil 20-12-2026) — Toshi Bot (Mac mini) -> WhatsApp Business API (AiSensy, number 8287116904).
// Sends ONE approved template message, with the photo / PDF as a real attachment (header media), never a link in the text.
// Auth: header x-tsb-key must equal secret TSB_WA_KEY (made by the Toshi Bot app, pasted by Kapil in Supabase secrets).
// Sends only when secret AISENSY_LIVE === "1" (same switch as ToshiCRM); otherwise dry run (logged, nothing sent).
import { createClient } from "npm:@supabase/supabase-js@2";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
export function norm(m: any): string | null { let d = String(m || "").replace(/\D/g, "").replace(/^0+/, ""); if (d.length === 12 && d.startsWith("91")) d = d.slice(2); return /^[6-9]\d{9}$/.test(d) ? "91" + d : null; }
// Meta rule: a template variable may not contain new lines, tabs or more than 4 spaces in a row
export const clean = (s: any, n = 900) => String(s ?? "").replace(/[\r\n\t]+/g, " · ").replace(/ {4,}/g, "   ").trim().slice(0, n);
Deno.serve(async (req) => {
  try {
    const key = Deno.env.get("TSB_WA_KEY") || "";
    if (!key || req.headers.get("x-tsb-key") !== key) return J({ error: "forbidden" }, 403);
    const b = await req.json();
    const dest = norm(b.phone); if (!dest) return J({ error: "Number theek nahi (sirf Indian mobile)" }, 400);
    const campaign = String(b.campaign || ""); if (!/^[a-z0-9_]{3,60}$/.test(campaign)) return J({ error: "campaign name missing" }, 400);
    const params = (Array.isArray(b.params) ? b.params : []).map((p: any) => clean(p));
    let media: any = null, path = "";
    if (b.file_b64) {
      const name = String(b.filename || "file").replace(/[^\w.-]+/g, "_").slice(0, 80), ext = (name.split(".").pop() || "").toLowerCase();
      const type = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", pdf: "application/pdf" }[ext]; if (!type) return J({ error: "sirf png / jpg / pdf" }, 400);
      const bytes = Uint8Array.from(atob(b.file_b64), c => c.charCodeAt(0)); if (bytes.length > 5e6) return J({ error: "file 5 MB se badi" }, 400);
      path = `tsb/wa/${new Date().toISOString().slice(0, 10)}/${Date.now()}-${name}`;
      const up = await db.storage.from("crm-attachments").upload(path, bytes, { contentType: type, upsert: false }); if (up.error) return J({ error: "upload: " + up.error.message }, 500);
      const { data: s, error } = await db.storage.from("crm-attachments").createSignedUrl(path, 7 * 86400); if (error) return J({ error: "sign: " + error.message }, 500);
      media = { url: s.signedUrl, filename: name }; // AiSensy fetches it and sends it as the attachment
    }
    const live = Deno.env.get("AISENSY_LIVE") === "1" && b.dry_run !== true;
    let status = "dry_run", resp = "Dry run: nothing sent (AISENSY_LIVE is not 1).";
    if (live) {
      const body: any = { apiKey: Deno.env.get("AISENSY_API_KEY"), campaignName: campaign, destination: dest, userName: clean(b.name || "Sir", 60), source: "ToshiBot", templateParams: params };
      if (media) body.media = media;
      const x = await fetch("https://backend.aisensy.com/campaign/t1/api/v2", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      resp = (await x.text()).slice(0, 500); status = x.ok && !/"success"\s*:\s*(false|"false")|errorMessage/.test(resp) ? "sent" : "failed";
    }
    await db.from("crm_whatsapp_log").insert({ module: "toshibot", record_id: crypto.randomUUID(), // column is NOT NULL (uuid)
      kind: "tsb_" + String(b.from || "bot").slice(0, 30), campaign, destination: dest, user_name: clean(b.name || "", 60), params, media_path: path || null, status, response: resp, actor_name: "Toshi Bot (Mac mini)" });
    return J({ ok: status !== "failed", status, response: resp });
  } catch (e) { return J({ error: String(e).slice(0, 300) }, 500); }
});
