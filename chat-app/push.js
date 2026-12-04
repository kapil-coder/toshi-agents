// Toshi Bot v3.10 rev B (04-12-2026): Web Push (the app's own phone / Mac notifications), no npm packages.
// RFC 8291 (aes128gcm payload encryption) + RFC 8292 (VAPID, ES256). Keys and subscriptions stay in iCloud on the Mac.
'use strict';
const crypto = require('crypto'), fs = require('fs'), https = require('https'), http = require('http');

const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();

function loadKeys(file) {
  try { const k = JSON.parse(fs.readFileSync(file, 'utf8')); if (k.pub && k.priv) return k; } catch {}
  const e = crypto.createECDH('prime256v1'); e.generateKeys();
  const k = { pub: b64u(e.getPublicKey()), priv: b64u(e.getPrivateKey()) };
  try { fs.writeFileSync(file, JSON.stringify(k)); } catch {}
  return k;
}
function vapidJwt(keys, endpoint, subject) {
  const pub = unb64u(keys.pub), aud = new URL(endpoint).origin;
  const jwk = { kty: 'EC', crv: 'P-256', x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), d: keys.priv };
  const key = crypto.createPrivateKey({ key: jwk, format: 'jwk' });
  const head = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' })), body = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject }));
  const sig = crypto.sign('sha256', Buffer.from(head + '.' + body), { key, dsaEncoding: 'ieee-p1363' });
  return head + '.' + body + '.' + b64u(sig);
}
function encrypt(sub, payload) {
  const ua = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const as = crypto.createECDH('prime256v1'); as.generateKeys(); const asPub = as.getPublicKey();
  const shared = as.computeSecret(ua);
  const prkKey = hmac(auth, shared);
  const ikm = hmac(prkKey, Buffer.concat([Buffer.from('WebPush: info\0'), ua, asPub, Buffer.from([1])])).slice(0, 32);
  const salt = crypto.randomBytes(16), prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: aes128gcm\0'), Buffer.from([1])])).slice(0, 16);
  const nonce = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: nonce\0'), Buffer.from([1])])).slice(0, 12);
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const ct = Buffer.concat([c.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPub.length]), asPub, ct]);
}
// send one push; resolves with 'status [error text]' (404 / 410 = subscription gone)
function sendPush(keys, sub, data, subject) {
  return new Promise(resolve => {
    let u; try { u = new URL(sub.endpoint); } catch { return resolve(0); }
    const body = encrypt(sub, JSON.stringify(data));
    const headers = { 'Content-Type': 'application/octet-stream', 'Content-Encoding': 'aes128gcm', TTL: '86400', Urgency: data.urgent ? 'high' : 'normal',
      Authorization: 'vapid t=' + vapidJwt(keys, sub.endpoint, subject) + ', k=' + keys.pub, 'Content-Length': body.length };
    if (data.tag) headers.Topic = String(data.tag).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) || undefined;
    if (!headers.Topic) delete headers.Topic;
    const mod = u.protocol === 'http:' ? http : https;
    const r = mod.request(u, { method: 'POST', headers, timeout: 15000 }, res => { let t = ''; res.on('data', c => { if (t.length < 300) t += c; }); res.on('end', () => resolve(res.statusCode + (res.statusCode >= 300 ? ' ' + t.replace(/\s+/g, ' ').slice(0, 160) : ''))); });
    r.on('timeout', () => { r.destroy(); resolve('0 timeout'); }); r.on('error', e => resolve('0 ' + (e.code || e.message))); r.end(body);
  });
}
// test helper: decrypt what encrypt() made, with the receiver's private key (proves the format)
function decryptForTest(uaPriv, authB64, buf) {
  const salt = buf.slice(0, 16), idlen = buf[20], asPub = buf.slice(21, 21 + idlen), ct = buf.slice(21 + idlen);
  const ua = crypto.createECDH('prime256v1'); ua.setPrivateKey(uaPriv); const uaPub = ua.getPublicKey(), shared = ua.computeSecret(asPub);
  const prkKey = hmac(unb64u(authB64), shared);
  const ikm = hmac(prkKey, Buffer.concat([Buffer.from('WebPush: info\0'), uaPub, asPub, Buffer.from([1])])).slice(0, 32);
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: aes128gcm\0'), Buffer.from([1])])).slice(0, 16);
  const nonce = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: nonce\0'), Buffer.from([1])])).slice(0, 12);
  const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce); d.setAuthTag(ct.slice(-16));
  const pt = Buffer.concat([d.update(ct.slice(0, -16)), d.final()]); return pt.slice(0, pt.lastIndexOf(2)).toString('utf8');
}
module.exports = { loadKeys, sendPush, encrypt, vapidJwt, decryptForTest, b64u, unb64u };
