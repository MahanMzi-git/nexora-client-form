import { createSubmissionSchema } from '../../shared/validation.js';
import { project } from '../../shared/project.js';
import type { ProjectConfig } from '../../shared/form.js';
import { SUCCESS } from '../../shared/form.js';
import { loadMailConfig } from './services/mail.js';
import { DeliveryError, sendSubmission } from './services/brevo.js';

export interface Env {
  BREVO_API_KEY?: string;
  MAIL_FROM?: string;
  MAIL_TO?: string;
  ASSETS: Fetcher;
  SUBMISSION_LIMITER: RateLimit;
}
const MAX_BODY = 128 * 1024;
const TTL = 30 * 60 * 1000;
type Entry = { fingerprint: string; accepted: boolean; busy: boolean; created: number };
const securityHeaders = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000',
};
function json(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { ...securityHeaders, 'Cache-Control': 'no-store', ...extra } });
}
async function readBody(request: Request) {
  if (Number(request.headers.get('Content-Length')) > MAX_BODY) throw new RangeError();
  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError();
  let size = 0; const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY) { await reader.cancel(); throw new RangeError(); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(bytes)) as unknown;
}

export function createWorker(fetcher: typeof fetch = fetch, now: () => number = Date.now, form: ProjectConfig = project) {
  const submissionSchema = createSubmissionSchema(form);
  // Per-isolate, bounded metadata only. No questionnaire content is cached.
  const entries = new Map<string, Entry>();
  return {
    async fetch(request: Request, env: Env): Promise<Response> {
      try {
        const url = new URL(request.url);
        if (url.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
          url.protocol = 'https:'; return new Response(null, { status: 308, headers: { ...securityHeaders, Location: url.href } });
        }
        if (url.pathname !== '/api' && !url.pathname.startsWith('/api/')) {
          const asset = await env.ASSETS.fetch(request);
          const response = new Response(asset.body, asset);
          for (const [name, value] of Object.entries(securityHeaders)) response.headers.set(name, value);
          return response;
        }
        if (url.pathname === '/api/health' && request.method === 'GET') return json({ ok: true });
        if (url.pathname !== '/api/submit') return json({ message: 'مسیر درخواست پیدا نشد.' }, 404);
        if (request.method !== 'POST') return json({ message: 'روش درخواست مجاز نیست.' }, 405, { Allow: 'POST' });
        const origin = request.headers.get('Origin');
        if ((origin && origin !== url.origin) || request.headers.get('Sec-Fetch-Site') === 'cross-site') {
          return json({ message: 'ارسال فرم فقط از همین وب‌سایت مجاز است.' }, 403);
        }
        // Cloudflare supplies this header; do not trust client X-Forwarded-For.
        const ip = request.headers.get('CF-Connecting-IP') || 'local-development';
        if (!env.SUBMISSION_LIMITER || !(await env.SUBMISSION_LIMITER.limit({ key: `submit:${ip}` })).success) {
          return json({ message: 'تعداد تلاش‌ها بیش از حد مجاز است. یک دقیقه دیگر دوباره تلاش کنید.' }, 429, { 'Retry-After': '60' });
        }
        if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
          return json({ message: 'نوع محتوای درخواست باید JSON باشد.' }, 415);
        }
        let input: unknown;
        try { input = await readBody(request); } catch (error) {
          return json({ message: error instanceof RangeError ? 'حجم پاسخ‌ها بیش از حد مجاز است.' : 'ساختار درخواست معتبر نیست.' }, error instanceof RangeError ? 413 : 400);
        }
        if (input && typeof input === 'object' && 'website' in input && input.website) return json({ message: 'ارسال فرم معتبر نیست.' }, 400);
        if (input && typeof input === 'object' && 'submissionId' in input && typeof input.submissionId === 'string') {
          input.submissionId = input.submissionId.trim().toLowerCase();
        }
        const parsed = submissionSchema.safeParse(input);
        if (!parsed.success) return json({ message: 'لطفاً پاسخ‌های مشخص‌شده را بررسی کنید.', errors: Object.fromEntries(parsed.error.issues.map(i => [String(i.path.at(-1)), i.message])) }, 400);
        let config;
        try { config = loadMailConfig(env); } catch { return json({ message: 'سرویس ارسال ایمیل هنوز آماده نیست. پاسخ‌ها را نگه دارید و با NEXORA تماس بگیرید.' }, 503); }
        const { answers, submissionId } = parsed.data;
        const time = now();
        for (const [key, entry] of entries) if (!entry.busy && time - entry.created >= TTL) entries.delete(key);
        const canonical = JSON.stringify([form.id, config.from, config.recipients, Object.entries(answers).sort(([a], [b]) => a.localeCompare(b))]);
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
        const fingerprint = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
        let entry = entries.get(submissionId);
        if (entry && entry.fingerprint !== fingerprint) return json({ message: 'پاسخ‌ها تغییر کرده‌اند. دوباره آن‌ها را مرور و ارسال کنید.' }, 409);
        if (entry?.accepted) return json({ ok: true, message: SUCCESS });
        if (entry?.busy) return json({ message: 'پاسخ‌ها در حال ارسال هستند. کمی صبر کنید.' }, 409);
        if (!entry) {
          if (entries.size >= 1000) return json({ message: 'سامانه موقتاً شلوغ است. چند دقیقه دیگر دوباره تلاش کنید.' }, 503);
          entry = { fingerprint, accepted: false, busy: false, created: time }; entries.set(submissionId, entry);
        }
        entry.busy = true;
        try {
          await sendSubmission(config, answers, submissionId, fetcher, form);
          entry.accepted = true;
          return json({ ok: true, message: SUCCESS });
        } catch (error) {
          const delivery = error instanceof DeliveryError ? error : new DeliveryError();
          return json({ message: delivery.message }, delivery.status, delivery.retryAfter ? { 'Retry-After': delivery.retryAfter } : {});
        } finally { entry.busy = false; }
      } catch {
        // Never log request bodies, API keys or raw upstream errors.
        return json({ message: 'خطایی رخ داد. پاسخ‌ها را نگه دارید و دوباره تلاش کنید.' }, 503);
      }
    },
  };
}
