import { describe, it, expect, vi } from 'vitest';
import { createWorker, type Env } from '../server/src/app';
import { loadMailConfig, renderMail } from '../server/src/services/mail';
import { BREVO_ENDPOINT } from '../server/src/services/brevo';
import { sections, questions, PROJECT, type Answers } from '../shared/questionnaire';
import { allQuestions } from '../shared/form';
import { project } from '../shared/project';
import { answersSchema } from '../shared/validation';

const recipients = ['mahan.mizani@gmail.com', 'nexora.imennet.v@gmail.com'];
const env = () => ({
  BREVO_API_KEY: 'test-only-api-key', MAIL_FROM: 'forms@example.com', MAIL_TO: recipients.join(','),
  ASSETS: { fetch: vi.fn(async () => new Response('asset')) },
  SUBMISSION_LIMITER: { limit: vi.fn(async () => ({ success: true })) },
}) as unknown as Env;
function validAnswers(): Answers {
  return Object.fromEntries(questions.map(q => [q.id, q.options ? q.type === 'checkbox' ? [q.options[0]] : q.options[0] : q.id === 'email' ? 'client@example.com' : q.id === 'phone' ? '۰۹۱۲۳۴۵۶۷۸۹' : q.required ? 'مجموعه آزمایشی' : '']));
}
const payload = () => ({ answers: validAnswers(), confirmed: true, website: '', submissionId: crypto.randomUUID() });
function req(body: unknown, headers: Record<string, string> = {}) {
  return new Request('https://form.example/api/submit', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
}
const accepted = () => Response.json({ messageId: '<test@example.com>' }, { status: 201 });
const mockBrevo = () => vi.fn<typeof fetch>(async () => accepted());

describe('unchanged questionnaire and validation', () => {
  it('keeps all twelve sections and every original question', () => {
    expect(sections.map(s => s.id)).toEqual(['organization', 'pages', 'services', 'requests', 'management', 'contact', 'design', 'content', 'extras', 'security', 'current', 'priorities']);
    expect(questions).toHaveLength(59);
  });
  it('validates each required answer, consultation and Persian phone digits', () => {
    const a = validAnswers(); a.online_request = 'نیاز به مشاوره دارم';
    expect(answersSchema.safeParse(a).success).toBe(true);
    for (const q of questions.filter(q => q.required)) { const invalid = { ...a }; delete invalid[q.id]; expect(answersSchema.safeParse(invalid).success, q.id).toBe(false); }
  });
  it('rejects invalid email, phone, options, types, unknown fields, duplicates and long text', () => {
    for (const change of [{ email: 'no' }, { phone: 'abc' }, { page_0: 'maybe' }, { style: ['بله'] }, { channels: ['invalid'] }, { extra: 'injected' }, { company: 'x'.repeat(4001) }, { goals: ['سایر موارد'] }, { channels: ['ایمیل', 'ایمیل'] }]) expect(answersSchema.safeParse({ ...validAnswers(), ...change }).success).toBe(false);
    expect(answersSchema.safeParse({ ...validAnswers(), goals: ['سایر موارد'], goals_other: 'هدف دیگر' }).success).toBe(true);
  });
});
describe('email rendering and configuration', () => {
  it('includes all sections/questions, contact details, project, Tehran date, unanswered optional fields and safe HTML', () => {
    const a = validAnswers(); a.company = '<img src=x onerror=alert(1)>'; a.notes = 'خط اول\nخط دوم';
    const mail = renderMail(a, new Date('2026-12-07T10:00:00Z'));
    for (const s of sections) { expect(mail.text).toContain(s.title); expect(mail.html).toContain(s.title); }
    for (const q of allQuestions(project)) { expect(mail.text).toContain(q.label); expect(mail.html).toContain(q.label); }
    for (const value of [PROJECT, 'client@example.com', '۰۹۱۲۳۴۵۶۷۸۹', 'مجموعه آزمایشی', 'پاسخ داده نشده', 'زمان ثبت (تهران)', 'خط اول\nخط دوم']) expect(mail.text).toContain(value);
    expect(mail.subject).toBe('پاسخ جدید فرم نیازسنجی | عدالت‌ورزان کوروش');
    expect(mail.html).toContain('&lt;img'); expect(mail.html).not.toContain('<img'); expect(mail.html).toContain('dir="rtl"');
    expect(renderMail({ ...a, goals: ['سایر موارد'], goals_other: 'هدف دیگر' }).text).toContain('هدف دیگر');
  });
  it('parses/deduplicates configurable recipients and allows adding team members without code edits', () => {
    const config = loadMailConfig({ ...env(), MAIL_TO: ` ${recipients[0].toUpperCase()}, ${recipients[1]},${recipients[0]},third@example.com ` });
    expect(config.recipients).toEqual([...recipients, 'third@example.com']);
  });
  it('rejects missing key, empty or injected recipients/sender and unsafe API headers', () => {
    for (const invalid of [{ BREVO_API_KEY: '' }, { BREVO_API_KEY: 'key\r\ninject' }, { MAIL_FROM: 'forms@example.com\r\nBcc: attacker@example.com' }, { MAIL_TO: 'invalid' }, { MAIL_TO: `${recipients[0]},` }, { MAIL_TO: '' }, { MAIL_TO: `${recipients[0]}\r\nBcc: attacker@example.com` }]) expect(() => loadMailConfig({ ...env(), ...invalid })).toThrow();
  });
});
describe('Worker API and mocked Brevo HTTPS flow', () => {
  it('sends both recipients, HTML/plain text, secret header and UUID idempotency key to the fixed HTTPS endpoint', async () => {
    const fetcher = mockBrevo(); const worker = createWorker(fetcher); const p = payload();
    const response = await worker.fetch(req(p), env());
    expect(response.status).toBe(200); expect((await response.json()).ok).toBe(true);
    const [url, init] = fetcher.mock.calls[0]; expect(url).toBe(BREVO_ENDPOINT);
    expect(init).toMatchObject({ method: 'POST', redirect: 'error', headers: { 'api-key': 'test-only-api-key' } });
    const sent = JSON.parse(init!.body as string);
    expect(sent.to).toEqual(recipients.map(email => ({ email })));
    expect(sent.headers.idempotencyKey).toBe(p.submissionId);
    expect(sent.sender.email).toBe('forms@example.com');
    expect(sent.htmlContent).toContain('dir="rtl"'); expect(sent.textContent).toContain(PROJECT);
    expect(JSON.stringify([...response.headers])).not.toContain('test-only-api-key');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });
  it('deduplicates uppercase and lowercase UUIDs and sends the lowercase provider key', async () => {
    const fetcher = mockBrevo(); const worker = createWorker(fetcher);
    const p = { ...payload(), submissionId: 'abcdef01-2345-4678-9abc-def012345678' };
    expect((await worker.fetch(req({ ...p, submissionId: p.submissionId.toUpperCase() }), env())).status).toBe(200);
    expect((await worker.fetch(req(p), env())).status).toBe(200);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetcher.mock.calls[0][1]!.body as string).headers.idempotencyKey).toBe(p.submissionId);
  });
  it('trims surrounding UUID whitespace before validation and deduplication', async () => {
    const fetcher = mockBrevo(); const worker = createWorker(fetcher); const p = payload();
    expect((await worker.fetch(req({ ...p, submissionId: ` \t${p.submissionId}\r\n ` }), env())).status).toBe(200);
    expect((await worker.fetch(req(p), env())).status).toBe(200);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetcher.mock.calls[0][1]!.body as string).headers.idempotencyKey).toBe(p.submissionId);
  });
  it('returns 409 for different answers with the same normalized UUID', async () => {
    const fetcher = mockBrevo(); const worker = createWorker(fetcher);
    const p = { ...payload(), submissionId: 'abcdef01-2345-4678-9abc-def012345678' };
    expect((await worker.fetch(req(p), env())).status).toBe(200);
    expect((await worker.fetch(req({ ...p, submissionId: ` ${p.submissionId.toUpperCase()} `, answers: { ...p.answers, company: 'تغییر' } }), env())).status).toBe(409);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('delivers identical answers independently when UUIDs differ', async () => {
    const fetcher = mockBrevo(); const worker = createWorker(fetcher);
    const p = { ...payload(), submissionId: 'abcdef01-2345-4678-9abc-def012345678' };
    const otherId = 'abcdef01-2345-4678-9abc-def012345679';
    expect((await worker.fetch(req(p), env())).status).toBe(200);
    expect((await worker.fetch(req({ ...p, submissionId: otherId }), env())).status).toBe(200);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls.map(call => JSON.parse(call[1]!.body as string).headers.idempotencyKey)).toEqual([p.submissionId, otherId]);
  });
  it('still rejects malformed and non-string submission IDs after normalization', async () => {
    const fetcher = mockBrevo(); const worker = createWorker(fetcher); const p = payload();
    for (const submissionId of [undefined, null, 123, {}, [], ' \t ', ' not-a-uuid ', ` ${p.submissionId}extra `]) {
      expect((await worker.fetch(req({ ...p, submissionId }), env())).status).toBe(400);
    }
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('does not return success while Brevo is pending; blocks concurrent normalized duplicates and reuses confirmed success', async () => {
    let resolve!: (v: Response) => void;
    const fetcher = vi.fn<typeof fetch>(() => new Promise(r => { resolve = r; }));
    const worker = createWorker(fetcher); const p = payload(); let done = false;
    const first = worker.fetch(req(p), env()).then(r => { done = true; return r; });
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1)); expect(done).toBe(false);
    expect((await worker.fetch(req({ ...p, submissionId: ` ${p.submissionId.toUpperCase()} ` }), env())).status).toBe(409);
    resolve(accepted()); expect((await first).status).toBe(200);
    expect((await worker.fetch(req(p), env())).status).toBe(200); expect(fetcher).toHaveBeenCalledTimes(1);
    expect((await worker.fetch(req({ ...p, answers: { ...p.answers, company: 'تغییر' } }), env())).status).toBe(409);
  });
  it.each([400, 401, 402, 403, 429, 500, 503])('handles Brevo HTTP %s without exposing upstream body or faking success', async status => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ message: 'test-only-api-key secret internals' }, { status }));
    const response = await createWorker(fetcher).fetch(req(payload()), env());
    expect(response.status).toBe(status === 429 ? 429 : 502);
    const text = await response.text(); expect(text).not.toContain('test-only-api-key'); expect(text).not.toContain('"ok":true');
  });
  it.each([new Response('not json', { status: 201 }), Response.json({}, { status: 201 }), Response.json({ messageId: '' }, { status: 201 }), Response.json({ messageId: 'id' }, { status: 200 })])('rejects malformed or unconfirmed success response %#', async response => {
    expect((await createWorker(vi.fn<typeof fetch>(async () => response)).fetch(req(payload()), env())).status).toBe(502);
  });
  it('handles network/timeout failure and retries with unchanged answers and normalized ID', async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValueOnce(new DOMException('secret detail', 'TimeoutError')).mockResolvedValueOnce(accepted());
    const worker = createWorker(fetcher); const p = payload();
    expect((await worker.fetch(req({ ...p, submissionId: ` ${p.submissionId.toUpperCase()} ` }), env())).status).toBe(502);
    expect((await worker.fetch(req(p), env())).status).toBe(200);
    for (const call of fetcher.mock.calls) expect(JSON.parse(call[1]!.body as string).headers.idempotencyKey).toBe(p.submissionId);
  });
  it('never treats an unconfirmed provider duplicate as success, even after isolate replacement', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ code: 'duplicate_parameter' }, { status: 400 }));
    const response = await createWorker(fetcher).fetch(req(payload()), env());
    expect(response.status).toBe(409); expect(await response.text()).toContain('تأیید ارسال در دسترس نیست');
  });
  it('expires bounded in-isolate dedupe metadata after 30 minutes', async () => {
    let time = 0; const fetcher = mockBrevo(); const worker = createWorker(fetcher, () => time); const p = payload();
    await worker.fetch(req(p), env()); time = 29 * 60 * 1000; await worker.fetch(req(p), env()); expect(fetcher).toHaveBeenCalledTimes(1);
    time = 31 * 60 * 1000; await worker.fetch(req(p), env()); expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('blocks invalid, unconfirmed, arbitrary recipients and honeypot without calling Brevo', async () => {
    const fetcher = mockBrevo(); const worker = createWorker(fetcher);
    for (const p of [{ ...payload(), answers: {} }, { ...payload(), confirmed: false }, { ...payload(), to: 'attacker@example.com' }, { ...payload(), website: 'spam' }]) expect((await worker.fetch(req(p), env())).status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('limits actual streamed bytes even with missing or lying Content-Length', async () => {
    const worker = createWorker(mockBrevo());
    for (const length of [undefined, '1', '999999']) {
      const request = new Request('https://form.example/api/submit', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(length ? { 'Content-Length': length } : {}) }, body: JSON.stringify({ text: 'ا'.repeat(70000) }) });
      expect((await worker.fetch(request, env())).status).toBe(413);
    }
    expect((await worker.fetch(new Request('https://form.example/api/submit', { method: 'POST', body: '{', headers: { 'Content-Type': 'application/json' } }), env())).status).toBe(400);
    expect((await worker.fetch(new Request('https://form.example/api/submit', { method: 'POST', body: '{}' }), env())).status).toBe(415);
  });
  it('uses the Cloudflare limiter with trusted IP, fails closed and returns Retry-After', async () => {
    const e = env(); const limit = vi.fn(async () => ({ success: false })); e.SUBMISSION_LIMITER = { limit } as unknown as RateLimit;
    const fetcher = mockBrevo(); const response = await createWorker(fetcher).fetch(req(payload(), { 'CF-Connecting-IP': '192.0.2.1', 'X-Forwarded-For': 'fake' }), e);
    expect(response.status).toBe(429); expect(response.headers.get('Retry-After')).toBe('60'); expect(limit).toHaveBeenCalledWith({ key: 'submit:192.0.2.1' }); expect(fetcher).not.toHaveBeenCalled();
    e.SUBMISSION_LIMITER = undefined as unknown as RateLimit; expect((await createWorker(fetcher).fetch(req(payload()), e)).status).toBe(429);
  });
  it('rejects cross-origin/null Origin and preflight, allows same origin, never enables wildcard CORS', async () => {
    const fetcher = mockBrevo(); const worker = createWorker(fetcher);
    for (const origin of ['https://attacker.example', 'null']) expect((await worker.fetch(req(payload(), { Origin: origin }), env())).status).toBe(403);
    expect((await worker.fetch(req(payload(), { 'Sec-Fetch-Site': 'cross-site' }), env())).status).toBe(403);
    const preflight = await worker.fetch(new Request('https://form.example/api/submit', { method: 'OPTIONS' }), env());
    expect(preflight.status).toBe(405); expect(preflight.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect((await worker.fetch(req(payload(), { Origin: 'https://form.example' }), env())).status).toBe(200);
  });
  it('validates config before sending, and health does not claim mail readiness', async () => {
    const e = env(); e.BREVO_API_KEY = undefined; const fetcher = mockBrevo(); const worker = createWorker(fetcher);
    expect((await worker.fetch(req(payload()), e)).status).toBe(503); expect(fetcher).not.toHaveBeenCalled();
    expect((await worker.fetch(new Request('https://form.example/api/health'), e)).status).toBe(200);
  });
  it('routes API 404 separately from static assets and adds security headers', async () => {
    const worker = createWorker(mockBrevo()); const e = env();
    const missing = await worker.fetch(new Request('https://form.example/api/unknown'), e); expect(missing.status).toBe(404);
    const asset = await worker.fetch(new Request('https://form.example/'), e); expect(await asset.text()).toBe('asset');
    expect(asset.headers.get('X-Content-Type-Options')).toBe('nosniff'); expect(asset.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
    const redirect = await worker.fetch(new Request('http://form.example/api/health'), e); expect(redirect.status).toBe(308); expect(redirect.headers.get('Location')).toBe('https://form.example/api/health');
  });
});
