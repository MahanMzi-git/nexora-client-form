import nodemailer from 'nodemailer';
import { z } from 'zod';
import { sections, PROJECT, answerText, otherQuestion, type Answers } from '../../../shared/questionnaire.js';

export type MailConfig = { from: string; recipients: string[] };
export type DeliveryResult = { accepted: readonly unknown[]; rejected: readonly unknown[] };
export type Mailer = { sendMail: (mail: { from: string; to: string[]; subject: string; text: string; html: string }) => Promise<DeliveryResult> };
export function loadMailConfig(env: NodeJS.ProcessEnv) {
  const schema = z.object({
    SMTP_HOST: z.string().trim().min(1), SMTP_PORT: z.coerce.number().int().min(1).max(65535),
    SMTP_SECURE: z.enum(['true', 'false']), SMTP_USER: z.string().min(1), SMTP_PASS: z.string().min(1),
    MAIL_FROM: z.email(), MAIL_TO: z.string().min(1),
  });
  const result = schema.safeParse(env);
  if (!result.success) throw new Error(`تنظیمات ایمیل نامعتبر است: ${[...new Set(result.error.issues.map(i => i.path[0]))].join(', ')}`);
  const e = result.data;
  const recipients = [...new Set(e.MAIL_TO.split(',').map(v => v.trim().toLowerCase()).filter(Boolean))];
  if (!recipients.length || recipients.some(v => !z.email().safeParse(v).success)) throw new Error('MAIL_TO باید شامل آدرس‌های ایمیل معتبر با جداکنندهٔ کاما باشد.');
  if (e.SMTP_PORT === 465 && e.SMTP_SECURE !== 'true') throw new Error('برای پورت 465 مقدار SMTP_SECURE باید true باشد.');
  const transport = nodemailer.createTransport({
    host: e.SMTP_HOST, port: e.SMTP_PORT, secure: e.SMTP_SECURE === 'true',
    requireTLS: e.SMTP_SECURE !== 'true', auth: { user: e.SMTP_USER, pass: e.SMTP_PASS },
    connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000,
  });
  return { transport, config: { from: e.MAIL_FROM, recipients } };
}
export const escapeHtml = (v: string) => v.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export function renderMail(answers: Answers, date = new Date()) {
  const stamp = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'full', timeStyle: 'long', timeZone: 'Asia/Tehran' }).format(date);
  const heading = `پاسخ جدید فرم نیازسنجی\n${PROJECT}\nنام مجموعه: ${answerText(answers.company)}\nنماینده: ${answerText(answers.representative)}\nشماره تماس: ${answerText(answers.phone)}\nایمیل: ${answerText(answers.email)}\nزمان ثبت (تهران): ${stamp}`;
  const groups = sections.map(s => ({ ...s, questions: s.id === 'priorities' ? [...s.questions, otherQuestion] : s.questions }));
  const text = heading + '\n\n' + groups.map(s => s.title + '\n' + s.questions.map(q => `${q.label}\n${answerText(answers[q.id])}`).join('\n\n')).join('\n\n────────────\n\n');
  const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"></head><body style="margin:0;background:#f3f5f8;color:#142d4e;font-family:Tahoma,Arial,sans-serif;line-height:1.9"><div style="max-width:720px;margin:24px auto;background:white;padding:32px"><div dir="ltr" style="font-weight:bold;font-size:24px">NEXORA</div><h1 style="font-size:22px">پاسخ جدید فرم نیازسنجی</h1><p style="white-space:pre-wrap">${escapeHtml(heading)}</p>${groups.map(s => `<h2 style="font-size:18px;background:#edf2f7;padding:12px">${escapeHtml(s.title)}</h2><table role="presentation" style="width:100%;border-collapse:collapse">${s.questions.map(q => `<tr><td style="padding:12px 0;border-bottom:1px solid #e1e7ed"><strong>${escapeHtml(q.label)}</strong><div style="color:#33465c;white-space:pre-wrap;overflow-wrap:anywhere">${escapeHtml(answerText(answers[q.id]))}</div></td></tr>`).join('')}</table>`).join('')}<p>ارسال‌شده از فرم نیازسنجی NEXORA</p></div></body></html>`;
  return { subject: 'پاسخ جدید فرم نیازسنجی | عدالت‌ورزان کوروش', text, html };
}
