# NEXORA client discovery form

## Platform
Web, Persian RTL, mobile/tablet/desktop.

## Stack
React, Vite, TypeScript, Tailwind and shared Zod validation. Cloudflare Worker with Static Assets and a native rate-limit binding. Brevo Transactional Email API over HTTPS. No SMTP or separate Node service.

## Users and purpose
NEXORA sends a public questionnaire to the representative of سامانه حقوقی عدالت‌ورزان کوروش. The representative fills twelve sections, reviews and confirms answers, then submits them by email to configured NEXORA recipients.

## Reuse boundary
The Justice Lawyers configuration remains the default. One trusted ProjectConfig per build defines public project content, questions and email subject/summary; browser and Worker select it through shared/project.ts. MAIL_TO remains server-only per-deployment configuration. Future forms use the shared rendering, validation, review, retry, security and Brevo engine without new infrastructure. No concurrent multi-project routing, project management or client-supplied project selection. Do not commit, push or deploy this refactor.

## Constraints
No authentication, database, dashboard, PDF or CRM. Answers remain in browser memory only. Brevo API key is a server-side Worker secret. Success requires a valid Brevo 201 response with a message ID for the configured-recipient request; this confirms acceptance, not eventual inbox delivery. Optional unanswered questions remain in the email. Use the providers' Free plans within quotas, no paid resources or trials required by the code. The GitHub origin is already configured. The migration request forbids pushing or deploying without fresh explicit approval.

## Brand commitments
Professional, restrained navy, white and neutral palette; reliable Persian font; no decorative imagery or excessive animation. The supplied brief is authoritative; ordinary implementation decisions are delegated by the user.
