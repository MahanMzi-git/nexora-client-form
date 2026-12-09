import { afterEach, describe, expect, it, vi } from 'vitest';
import { createServer, type ViteDevServer } from 'vite';
import { createServer as createHttpServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { createDevelopmentProxy, transformProjectMetadata } from '../vite.config';
import { createWorker, type Env } from '../server/src/app';
import { questions, type Answers } from '../shared/questionnaire';

const openServers: Array<{ vite?: ViteDevServer; target?: Server }> = [];

afterEach(async () => {
  for (const servers of openServers.splice(0)) {
    await servers.vite?.close();
    if (servers.target?.listening) await new Promise<void>(resolve => servers.target!.close(() => resolve()));
  }
});

function readRequestBody(request: IncomingMessage) {
  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    request.on('data', chunk => chunks.push(Buffer.from(chunk)));
    request.on('end', () => resolve(Buffer.concat(chunks)));
    request.on('error', reject);
  });
}

async function runWorkerRequest(worker: ReturnType<typeof createWorker>, env: Env, request: IncomingMessage, response: ServerResponse) {
  try {
    const headers = new Headers();
    for (const [name, value] of Object.entries(request.headers)) {
      if (Array.isArray(value)) headers.set(name, value.join(', '));
      else if (value !== undefined) headers.set(name, value);
    }
    const body = request.method === 'GET' || request.method === 'HEAD' ? undefined : await readRequestBody(request);
    const upstream = await worker.fetch(new Request(`http://${request.headers.host}${request.url}`, { method: request.method, headers, body }), env);
    response.writeHead(upstream.status, Object.fromEntries(upstream.headers.entries()));
    response.end(Buffer.from(await upstream.arrayBuffer()));
  } catch {
    response.writeHead(500);
    response.end();
  }
}

const validAnswers = (): Answers => Object.fromEntries(questions.map(q => [
  q.id,
  q.options ? q.type === 'checkbox' ? [q.options[0]] : q.options[0]
    : q.id === 'email' ? 'client@example.com'
      : q.id === 'phone' ? '۰۹۱۲۳۴۵۶۷۸۹'
        : q.required ? 'پاسخ آزمایشی' : '',
]));

describe('Vite development integration', () => {
  it('submits through the Vite proxy and Worker Origin guard using the development Origin', async () => {
    const brevo = vi.fn<typeof fetch>(async () => Response.json({ messageId: '<local@example.com>' }, { status: 201 }));
    const worker = createWorker(brevo);
    const env = {
      BREVO_API_KEY: 'test-only-key', MAIL_FROM: 'forms@example.com', MAIL_TO: 'team@example.com',
      ASSETS: { fetch: vi.fn(async () => new Response('asset')) },
      SUBMISSION_LIMITER: { limit: vi.fn(async () => ({ success: true })) },
    } as unknown as Env;
    const target = createHttpServer((request, response) => { void runWorkerRequest(worker, env, request, response); });
    await new Promise<void>(resolve => target.listen(0, '127.0.0.1', resolve));
    const address = target.address();
    if (!address || typeof address === 'string') throw new Error('Worker adapter did not open');
    const vite = await createServer({
      configFile: false,
      root: process.cwd(),
      server: { host: '127.0.0.1', port: 0, proxy: { '/api': createDevelopmentProxy(`http://127.0.0.1:${address.port}`) } },
    });
    openServers.push({ vite, target });
    await vite.listen();
    const viteAddress = vite.httpServer?.address();
    if (!viteAddress || typeof viteAddress === 'string') throw new Error('Vite server did not open');

    const response = await fetch(`http://127.0.0.1:${viteAddress.port}/api/submit`, {
      method: 'POST', headers: { Origin: `http://127.0.0.1:${viteAddress.port}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers: validAnswers(), confirmed: true, website: '', submissionId: crypto.randomUUID() }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true });
    expect(brevo).toHaveBeenCalledTimes(1);
  });

  it('leaves foreign Origins unchanged so the Worker continues to reject them', async () => {
    let receivedOrigin = '';
    const worker = createWorker(vi.fn<typeof fetch>());
    const env = {
      BREVO_API_KEY: 'test-only-key', MAIL_FROM: 'forms@example.com', MAIL_TO: 'team@example.com',
      ASSETS: { fetch: vi.fn(async () => new Response('asset')) },
      SUBMISSION_LIMITER: { limit: vi.fn(async () => ({ success: true })) },
    } as unknown as Env;
    const target = createHttpServer((request, response) => {
      receivedOrigin = request.headers.origin || '';
      void runWorkerRequest(worker, env, request, response);
    });
    await new Promise<void>(resolve => target.listen(0, '127.0.0.1', resolve));
    const address = target.address();
    if (!address || typeof address === 'string') throw new Error('Target server did not open');
    const vite = await createServer({
      configFile: false,
      root: process.cwd(),
      server: { host: '127.0.0.1', port: 0, proxy: { '/api': createDevelopmentProxy(`http://127.0.0.1:${address.port}`) } },
    });
    openServers.push({ vite, target });
    await vite.listen();
    const viteAddress = vite.httpServer?.address();
    if (!viteAddress || typeof viteAddress === 'string') throw new Error('Vite server did not open');

    const response = await fetch(`http://127.0.0.1:${viteAddress.port}/api/submit`, {
      method: 'POST', headers: { Origin: 'https://attacker.example', 'Content-Type': 'application/json' }, body: '{}',
    });
    expect(response.status).toBe(403);
    expect(receivedOrigin).toBe('https://attacker.example');
  });
});

describe('project metadata replacement', () => {
  it('preserves literal replacement sequences while escaping title and description', () => {
    const config = {
      documentTitle: 'Cost $& and $$ <title>',
      documentDescription: 'Description $$ and $& <meta>',
    };
    const html = transformProjectMetadata('<title>__NEXORA_TITLE__</title><meta name="description" content="__NEXORA_DESCRIPTION__">', config);
    expect(html).toBe('<title>Cost $&amp; and $$ &lt;title&gt;</title><meta name="description" content="Description $$ and $&amp; &lt;meta&gt;">');
  });
});

