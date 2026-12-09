// Run after npm run build. Local workerd only; no deployment or real email.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { unstable_dev } from 'wrangler';

const worker = await unstable_dev('server/src/index.ts', {
  config: 'wrangler.jsonc', ip: '127.0.0.1', port: 8791,
  persist: false, logLevel: 'error',
  local: true,
  vars: { BREVO_API_KEY: '', MAIL_FROM: '', MAIL_TO: '' },
  experimental: { disableExperimentalWarning: true, disableDevRegistry: true, watch: false, forceLocal: true },
});
const localFetch = (path, init) => fetch(`http://${worker.address}:${worker.port}${path}`, { ...init, signal: AbortSignal.timeout(10000) });
try {
  const root = await localFetch('/');
  assert.equal(root.status, 200);
  const html = await root.text(); assert.match(html, /lang="fa" dir="rtl"/);
  assert.match(root.headers.get('Content-Security-Policy'), /default-src 'self'/);
  const asset = html.match(/src="([^"]+\.js)"/)[1];
  assert.equal((await localFetch(asset)).status, 200);
  assert.equal((await (await localFetch('/api/health')).json()).ok, true);
  const missing = await localFetch('/api/unknown'); assert.equal(missing.status, 404);
  assert.match(missing.headers.get('Content-Type'), /application\/json/);
  assert.equal((await localFetch('/missing-page')).status, 404);
  const invalid = await localFetch('/api/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(invalid.status, 400);
  const crossOrigin = await localFetch('/api/submit', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://attacker.example' }, body: '{}' });
  assert.equal(crossOrigin.status, 403);
  const limitResults = [];
  for (let i = 0; i < 8; i++) limitResults.push((await localFetch('/api/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status);
  assert.ok(limitResults.includes(429), 'Native Workers rate-limit binding must block repeated requests');
  for (const file of await readdir('dist/client/assets')) {
    if (!/\.(js|css)$/.test(file)) continue;
    const source = await readFile(`dist/client/assets/${file}`, 'utf8');
    for (const forbidden of ['BREVO_API_KEY', 'MAIL_FROM', 'MAIL_TO', 'SMTP_PASS', 'SMTP_USER', 'NEXORA_BUILD_SECRET_SENTINEL', 'mahan.mizani@gmail.com', 'nexora.imennet.v@gmail.com']) {
      assert.equal(source.includes(forbidden), false, `Server-only value leaked into ${file}: ${forbidden}`);
    }
  }
  console.log('Local workerd smoke passed: Static Assets, headers, API routing/validation/CORS, native rate limiting and no frontend secrets. No real email sent.');
} finally { await worker.stop(); }
