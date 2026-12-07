import 'dotenv/config';
import { createApp } from './app.js';
import { loadMailConfig } from './services/mail.js';

async function start() {
  const { transport, config } = loadMailConfig(process.env);
  const port = Number(process.env.PORT || 3000);
  const proxy = Number(process.env.TRUST_PROXY_HOPS || 0);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT نامعتبر است.');
  if (!Number.isInteger(proxy) || proxy < 0 || proxy > 5) throw new Error('TRUST_PROXY_HOPS نامعتبر است.');
  try { await transport.verify(); } catch { throw new Error('اتصال SMTP تأیید نشد. میزبان، پورت، TLS و اطلاعات ورود را بررسی کنید.'); }
  const server = createApp(transport, config, { trustProxy: proxy }).listen(port, '0.0.0.0', () => console.log(`NEXORA listening on port ${port}`));
  process.on('SIGTERM', () => { server.close(() => { transport.close(); process.exit(0); }); });
}
start().catch((error: Error) => { console.error(error.message); process.exitCode = 1; });
