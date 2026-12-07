// Run after npm run build. No SMTP connection or real email is used.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import request from 'supertest';
import { createApp } from '../dist/server/server/src/app.js';

const app = createApp({ sendMail: async () => { throw new Error('SMTP must not be used by this smoke test'); } }, {
  from: 'forms@example.com', recipients: ['mahan.mizani@gmail.com', 'nexora.imennet.v@gmail.com'],
});
const root = await request(app).get('/');
assert.equal(root.status, 200);
assert.match(root.text, /lang="fa" dir="rtl"/);
assert.match(root.headers['content-security-policy'], /default-src 'self'/);
const asset = root.text.match(/src="([^"]+\.js)"/)[1];
assert.equal((await request(app).get(asset)).status, 200);
assert.equal((await request(app).get('/api/health')).body.ok, true);
assert.equal((await request(app).get('/api/unknown')).status, 404);
for (const file of await readdir('dist/client/assets')) {
  if (!/\.(js|css)$/.test(file)) continue;
  const source = await readFile(`dist/client/assets/${file}`, 'utf8');
  for (const forbidden of ['SMTP_PASS', 'SMTP_USER', 'MAIL_TO', 'NEXORA_BUILD_SECRET_SENTINEL', 'mahan.mizani@gmail.com', 'nexora.imennet.v@gmail.com']) {
    assert.equal(source.includes(forbidden), false, `Server-only value leaked into ${file}: ${forbidden}`);
  }
}
console.log('Production smoke passed: same-origin frontend/assets/API, security headers, no server configuration in client bundles.');
