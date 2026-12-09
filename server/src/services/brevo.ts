import type { Answers } from '../../../shared/form.js';
import { renderMail, type MailConfig } from './mail.js';
import { project } from '../../../shared/project.js';
import type { ProjectConfig } from '../../../shared/form.js';

export const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';
export class DeliveryError extends Error {
  constructor(public readonly status = 502, public readonly retryAfter?: string) {
    super(status === 409
      ? 'Brevo این شناسه را تکراری تشخیص داد؛ تأیید ارسال در دسترس نیست. پاسخ‌ها را نگه دارید و برای بررسی وضعیت با NEXORA تماس بگیرید.'
      : status === 429
        ? 'سرویس ایمیل موقتاً محدود شده است. پاسخ‌ها حفظ شده‌اند؛ کمی بعد دوباره تلاش کنید.'
        : 'ارسال ایمیل تأیید نشد. پاسخ‌های شما حفظ شده‌اند؛ کمی بعد دوباره تلاش کنید.');
  }
}

export async function sendSubmission(config: MailConfig & { apiKey: string }, answers: Answers, submissionId: string, fetcher: typeof fetch = fetch, form: ProjectConfig = project) {
  const mail = renderMail(answers, new Date(), form);
  let response: Response;
  try {
    response = await fetcher(BREVO_ENDPOINT, {
      method: 'POST', redirect: 'error',
      headers: { 'api-key': config.apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: config.from, name: 'NEXORA' },
        to: config.recipients.map(email => ({ email })),
        subject: mail.subject, htmlContent: mail.html, textContent: mail.text,
        headers: { idempotencyKey: submissionId },
      }),
      signal: AbortSignal.timeout(20000),
    });
  } catch { throw new DeliveryError(); }
  // Never return/log provider bodies or credentials.
  const body: unknown = await response.json().catch(() => null);
  const data = body && typeof body === 'object' ? body as Record<string, unknown> : {};
  if (!response.ok) {
    if (data.code === 'duplicate_parameter') throw new DeliveryError(409);
    if (response.status === 429) throw new DeliveryError(429, '60');
    throw new DeliveryError();
  }
  if (response.status !== 201 || typeof data.messageId !== 'string' || !data.messageId.trim()) throw new DeliveryError();
  return data.messageId;
}
