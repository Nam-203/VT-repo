import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
let io;
try {
  ({ io } = require('socket.io-client'));
} catch {
  ({ io } = require(resolve(process.cwd(), '../social-network-fe/node_modules/socket.io-client')));
}

const API = process.env.API_URL || 'http://localhost:3000/api/v1';
const WS = process.env.WS_URL || 'http://localhost:3003';
const FE = process.env.FE_URL || 'http://localhost:3100';

const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`PASS: ${name}`);
  } catch (err) {
    results.push({ name, ok: false, error: err instanceof Error ? err.message : String(err) });
    console.error(`FAIL: ${name} ->`, err instanceof Error ? err.message : err);
  }
}

async function login(identifier, password) {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password }),
  });
  assert.equal(res.status, 201, `Login failed for ${identifier}: ${res.status}`);
  const cookies = {};
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const sc of setCookies) {
    const pair = sc.split(';')[0];
    const idx = pair.indexOf('=');
    if (idx > 0) cookies[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim();
  }
  const cookieHeader = Object.entries(cookies)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
  return { cookies, cookieHeader, csrf: cookies.csrfToken };
}

function headersFor(session, extra = {}) {
  return {
    Cookie: session.cookieHeader,
    'X-CSRF-Token': session.csrf || '',
    ...extra,
  };
}

async function main() {
  const admin = await login('superadmin@example.com', 'Pass123@');
  const userA = await login('admin@example.com', 'Pass123@');
  const userB = await login('user@example.com', 'Pass123@');

  const userAMe = await (await fetch(`${API}/users/me`, { headers: headersFor(userA) })).json();
  const userBMe = await (await fetch(`${API}/users/me`, { headers: headersFor(userB) })).json();
  const adminMe = await (await fetch(`${API}/users/me`, { headers: headersFor(admin) })).json();

  // 1. Unauthenticated access denied
  await check('Unauthenticated access returns 401 on protected routes', async () => {
    for (const [method, path] of [
      ['POST', '/posts'],
      ['GET', '/conversations'],
      ['GET', '/admin/overview'],
      ['GET', '/creator/analytics'],
    ]) {
      const r = await fetch(`${API}${path}`, { method });
      assert.equal(r.status, 401, `${method} ${path} expected 401 got ${r.status}`);
    }
  });

  // 2. CSRF protection
  await check('CSRF missing/mismatch rejected with 403 on cookie-authed POST', async () => {
    const missing = await fetch(`${API}/posts`, {
      method: 'POST',
      headers: { Cookie: userA.cookieHeader, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'csrf test' }),
    });
    assert.equal(missing.status, 403, `Expected 403 missing CSRF, got ${missing.status}`);

    const bad = await fetch(`${API}/posts`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': 'invalid-csrf-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ content: 'csrf test' }),
    });
    assert.equal(bad.status, 403, `Expected 403 mismatched CSRF, got ${bad.status}`);
  });

  // 3. BOLA / IDOR on posts & media & chat & socket rooms
  const createdPost = await (
    await fetch(`${API}/posts`, {
      method: 'POST',
      headers: headersFor(userA, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ content: 'ASVS BOLA check post' }),
    })
  ).json();
  const postId = createdPost?.data?.id ?? createdPost?.id;
  assert.ok(postId, 'Failed to create fixture post');

  await check('BOLA: User B cannot PATCH or DELETE User A post', async () => {
    const patchRes = await fetch(`${API}/posts/${postId}`, {
      method: 'PATCH',
      headers: headersFor(userB, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ content: 'hacked' }),
    });
    assert.equal(patchRes.status, 403, `PATCH expected 403 got ${patchRes.status}`);

    const delRes = await fetch(`${API}/posts/${postId}`, {
      method: 'DELETE',
      headers: headersFor(userB),
    });
    assert.equal(delRes.status, 403, `DELETE expected 403 got ${delRes.status}`);
  });

  // Cleanup fixture post
  await fetch(`${API}/posts/${postId}`, { method: 'DELETE', headers: headersFor(userA) });

  await check('BOLA: Non-member cannot read private conversation or hijack Socket.IO room', async () => {
    const convRes = await (
      await fetch(`${API}/conversations`, {
        method: 'POST',
        headers: headersFor(admin, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          type: 'DIRECT',
          participantIds: [userAMe.data.userId],
        }),
      })
    ).json();
    const convId = convRes?.data?.id ?? convRes?.id;
    assert.ok(convId, 'Could not create conversation fixture');

    const readRes = await fetch(`${API}/conversations/${convId}/messages`, {
      headers: headersFor(userB),
    });
    assert.equal(readRes.status, 403, `Non-member read expected 403 got ${readRes.status}`);

    const sock = io(WS, {
      transports: ['websocket'],
      auth: { token: userB.cookies.accessToken },
      reconnection: false,
    });
    await new Promise((resolve, reject) => {
      sock.on('connect', resolve);
      sock.on('connect_error', reject);
      setTimeout(() => reject(new Error('Socket connect timeout')), 5000);
    });
    const ack = await new Promise((resolve) => {
      sock.emit('conversation:join', { conversationId: convId }, resolve);
    });
    sock.disconnect();
    assert.equal(ack?.ok, false, 'Non-member should NOT join private conversation room');
  });

  // 4. Privilege escalation denied
  await check('Privilege escalation: normal user cannot access /admin/*', async () => {
    const r1 = await fetch(`${API}/admin/overview`, { headers: headersFor(userB) });
    assert.equal(r1.status, 403, `/admin/overview expected 403 got ${r1.status}`);
    const r2 = await fetch(`${API}/admin/reports`, { headers: headersFor(userB) });
    assert.equal(r2.status, 403, `/admin/reports expected 403 got ${r2.status}`);
  });

  // 5. SQL Injection safety
  await check('SQLi payload in /search is safely parameterized', async () => {
    const sqli = encodeURIComponent(`' OR 1=1; DROP TABLE social.posts;--`);
    const r = await fetch(`${API}/search?q=${sqli}`);
    assert.equal(r.status, 200, `Expected 200 on SQLi search got ${r.status}`);
    const feed = await fetch(`${API}/feed/for-you`);
    assert.equal(feed.status, 200, 'social.posts table should remain intact');
  });

  // 6. Malicious upload rejection (magic bytes + disallowed ext)
  await check('Malicious HTML & spoofed MP4 upload rejected with 400', async () => {
    const htmlForm = new FormData();
    htmlForm.append('file', new Blob(['<script>alert(1)</script>'], { type: 'text/html' }), 'evil.html');
    const htmlRes = await fetch(`${API}/media/upload`, {
      method: 'POST',
      headers: headersFor(userB),
      body: htmlForm,
    });
    assert.equal(htmlRes.status, 400, `evil.html expected 400 got ${htmlRes.status}`);

    const spoofForm = new FormData();
    spoofForm.append('file', new Blob(['<script>alert(1)</script>'], { type: 'video/mp4' }), 'spoof.mp4');
    const spoofRes = await fetch(`${API}/media/upload`, {
      method: 'POST',
      headers: headersFor(userB),
      body: spoofForm,
    });
    assert.equal(spoofRes.status, 400, `spoof.mp4 expected 400 got ${spoofRes.status}`);
  });

  // 7. LiveKit webhook signature & ended-call token security
  await check('LiveKit webhook with invalid signature returns 401', async () => {
    const r = await fetch(`${API}/webhooks/livekit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/webhook+json',
        Authorization: 'Bearer invalid.jwt.signature',
      },
      body: JSON.stringify({ event: 'room_finished', room: { name: 'fake' } }),
    });
    assert.equal(r.status, 401, `Webhook expected 401 got ${r.status}`);
  });

  // 8. Security headers on Backend & Frontend
  await check('Security headers present & X-Powered-By stripped', async () => {
    const apiRes = await fetch(`${API}/health`);
    assert.equal(apiRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(apiRes.headers.get('x-powered-by'), null);

    const feRes = await fetch(`${FE}/`);
    assert.equal(feRes.headers.get('x-powered-by'), null);
  });

  void adminMe;
  void userBMe;

  const failed = results.filter((r) => !r.ok);
  console.log(`\nSummary: ${results.length - failed.length}/${results.length} OWASP ASVS L2 checks PASSED`);
  if (failed.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
