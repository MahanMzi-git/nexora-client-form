import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import nodemailer from 'nodemailer';
import { randomUUID } from 'node:crypto';
import { createApp } from '../server/src/app';
import { loadMailConfig, renderMail } from '../server/src/services/mail';
import { sections, questions, otherQuestion, type Answers } from '../shared/questionnaire';
import { answersSchema } from '../shared/validation';

const recipients = ['mahan.mizani@gmail.com', 'nexora.imennet.v@gmail.com'];
const config = { from: 'forms@example.com', recipients };
export function validAnswers(): Answers {
  return Object.fromEntries(questions.map(q => [q.id, q.options ? q.type === 'checkbox' ? [q.options[0]] : q.options[0] : q.id === 'email' ? 'client@example.com' : q.id === 'phone' ? '۰۹۱۲۳۴۵۶۷۸۹' : q.required ? 'مجموعه آزمایشی' : '']));
}
const payload = () => ({ answers: validAnswers(), confirmed: true, website: '', submissionId: randomUUID() });
const mockMailer = () => ({ sendMail: vi.fn(async () => ({ accepted: recipients, rejected: [] })) });

describe('validation', () => {
  it('validates all required answers and accepts consultation and Persian phone digits', () => {
    const a = validAnswers(); a.online_request = 'نیاز به مشاوره دارم';
    expect(answersSchema.safeParse(a).success).toBe(true);
    for (const q of questions.filter(q => q.required)) { const invalid = { ...a }; delete invalid[q.id]; expect(answersSchema.safeParse(invalid).success, q.id).toBe(false); }
  });
  it('rejects invalid emails, phones, options, types, unknown fields, duplicates and oversized text', () => {
    for (const change of [{ email: 'no' }, { phone: 'abc' }, { page_0: 'maybe' }, { style: ['بله'] }, { channels: ['invalid'] }, { extra: 'injected' }, { company: 'x'.repeat(4001) }, { goals: ['سایر موارد'] }, { channels: ['ایمیل', 'ایمیل'] }]) expect(answersSchema.safeParse({ ...validAnswers(), ...change }).success).toBe(false);
    expect(answersSchema.safeParse({ ...validAnswers(), goals: ['سایر موارد'], goals_other: 'هدف دیگر' }).success).toBe(true);
  });
});
describe('complete email', () => {
  it('includes every question, section, unanswered optional values, project, date and escapes HTML', async () => {
    const a = validAnswers(); a.company = '<img src=x onerror=alert(1)>'; a.notes = 'خط اول\nخط دوم';
    const mail = renderMail(a, new Date('2026-12-07T10:00:00Z'));
    for (const s of sections) expect(mail.text).toContain(s.title);
    for (const q of [...questions, otherQuestion]) { expect(mail.text).toContain(q.label); expect(mail.html).toContain(q.label); }
    expect(mail.text).toContain('پاسخ داده نشده'); expect(mail.text).toContain('زمان ثبت (تهران)');
    expect(mail.html).toContain('&lt;img'); expect(mail.html).not.toContain('<img');
    expect(mail.html).toContain('dir="rtl"');
    const transport = nodemailer.createTransport({ jsonTransport: true });
    const info = await transport.sendMail({ ...mail, ...config, to: recipients });
    const message = JSON.parse(info.message.toString());
    expect(message.to.map((v: { address: string }) => v.address)).toEqual(recipients);
    expect(message.text).toBe(mail.text); expect(message.html).toBe(mail.html);
  });
});
describe('submission API', () => {
  it('uses only configured recipients and returns success after SMTP acceptance', async () => {
    const mailer = mockMailer(); const app = createApp(mailer, config); const p = payload();
    const response = await request(app).post('/api/submit').send(p);
    expect(response.status).toBe(200); expect(response.body.ok).toBe(true);
    expect(mailer.sendMail.mock.calls[0][0]).toMatchObject({ to: recipients, from: config.from });
    expect((await request(app).post('/api/submit').send(p)).status).toBe(200);
    expect(mailer.sendMail).toHaveBeenCalledTimes(1);
    expect((await request(app).post('/api/submit').send({ ...p, answers: { ...p.answers, company: 'تغییر' } })).status).toBe(409);
  });
  it('blocks invalid, unconfirmed, injected recipients and honeypot submissions', async () => {
    const mailer = mockMailer(); const app = createApp(mailer, config);
    for (const p of [{ ...payload(), answers: {} }, { ...payload(), confirmed: false }, { ...payload(), to: 'attacker@example.com' }, { ...payload(), website: 'spam' }]) expect((await request(app).post('/api/submit').send(p)).status).toBe(400);
    expect(mailer.sendMail).not.toHaveBeenCalled();
  });
  it('returns Persian malformed JSON and body-size errors with security headers', async () => {
    const app = createApp(mockMailer(), config);
    const malformed = await request(app).post('/api/submit').set('Content-Type', 'application/json').send('{');
    expect(malformed.status).toBe(400); expect(malformed.headers['x-content-type-options']).toBe('nosniff');
    expect((await request(app).post('/api/submit').send({ text: 'x'.repeat(140000) })).status).toBe(413);
  });
  it('limits request rate', async () => {
    const app = createApp(mockMailer(), config, { rateMax: 2 });
    await request(app).post('/api/submit').send({}); await request(app).post('/api/submit').send({});
    expect((await request(app).post('/api/submit').send({})).status).toBe(429);
  });
  it('reports partial delivery and retries only recipients that did not accept', async () => {
    const sendMail = vi.fn().mockResolvedValueOnce({ accepted: [recipients[0]], rejected: [recipients[1]] }).mockResolvedValueOnce({ accepted: [recipients[1]], rejected: [] });
    const app = createApp({ sendMail }, config); const p = payload();
    expect((await request(app).post('/api/submit').send(p)).status).toBe(502);
    expect((await request(app).post('/api/submit').send(p)).status).toBe(200);
    expect(sendMail.mock.calls[1][0].to).toEqual([recipients[1]]);
  });
  it('handles SMTP failure without fake success or leaking error details', async () => {
    const sendMail = vi.fn().mockRejectedValue(new Error('secret-password'));
    const response = await request(createApp({ sendMail }, config)).post('/api/submit').send(payload());
    expect(response.status).toBe(502); expect(response.body.ok).not.toBe(true); expect(JSON.stringify(response.body)).not.toContain('secret-password');
  });
  it('prevents concurrent duplicate email sends', async () => {
    let resolve!: (v: { accepted: string[]; rejected: string[] }) => void;
    const sendMail = vi.fn(() => new Promise<{ accepted: string[]; rejected: string[] }>(r => { resolve = r; }));
    const app = createApp({ sendMail }, config); const p = payload();
    const first = request(app).post('/api/submit').send(p).then(v => v);
    await vi.waitFor(() => expect(sendMail).toHaveBeenCalledTimes(1));
    expect((await request(app).post('/api/submit').send(p)).status).toBe(409);
    resolve({ accepted: recipients, rejected: [] }); expect((await first).status).toBe(200);
  });
});
describe('SMTP startup config', () => {
  it('rejects missing configuration without printing secrets', () => { expect(() => loadMailConfig({ SMTP_PASS: 'hidden' })).toThrow(/SMTP_HOST/); });
  it('parses configurable recipients and rejects bad recipient or TLS settings', () => {
    const env = { SMTP_HOST: 'smtp.gmail.com', SMTP_PORT: '465', SMTP_SECURE: 'true', SMTP_USER: 'sender@example.com', SMTP_PASS: 'hidden', MAIL_FROM: 'sender@example.com', MAIL_TO: recipients.join(', ') };
    const loaded = loadMailConfig(env); expect(loaded.config.recipients).toEqual(recipients); loaded.transport.close();
    expect(() => loadMailConfig({ ...env, MAIL_TO: 'invalid' })).toThrow(/MAIL_TO/);
    expect(() => loadMailConfig({ ...env, SMTP_SECURE: 'false' })).toThrow(/465/);
  });
});
