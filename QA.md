# Submission ID normalization verification

Verified locally on **12 December 2026** on branch `fix/submission-id-normalization`, created from clean `main`.

The Worker trims surrounding whitespace and lowercases string `submissionId` values before schema validation. The validated UUID is used for in-isolate deduplication and the Brevo idempotency key. UUID validation, answer fingerprints, retry handling, concurrency handling and cache lifetime otherwise retain their existing behavior.

Tests verify case-insensitive UUID deduplication, surrounding whitespace, the normalized provider key, HTTP 409 for changed answers under the same normalized ID, independent delivery for different IDs with identical answers, rejection of malformed/non-string IDs, concurrent normalized duplicates and retries after a provider timeout. Brevo calls are mocked.

| Check | Actual result |
| --- | --- |
| `npm run check` | Passed: frontend/shared and Worker TypeScript checks |
| `npm test` | Passed: **43 tests in 3 files** |
| `npm run build` | Passed; nonfatal upstream Zod annotation warnings |

Only `server/src/app.ts`, `tests/server.test.ts` and `QA.md` are changed. At the initial local verification, no commit, push, merge, deployment or real email had been performed. Before committing, the complete diff against `main` was reviewed, and `npm test` (43 tests in 3 files) and `npm run check` passed again. UI tests, native workerd smoke, Wrangler dry run and dependency audit were not rerun for this fix; the migration results below are historical evidence.

## Historical Workers + Brevo migration verification

Verified locally on **7 December 2026**. Historical SMTP test evidence is preserved separately in [docs/qa-smtp-before-migration.md](docs/qa-smtp-before-migration.md); it is not presented as current Worker evidence.

No Cloudflare deployment, GitHub push, paid service activation or real email has been performed during this migration.

| Check | Actual result |
| --- | --- |
| Dependencies / lockfile | Installed; Express, SMTP and obsolete Node-server dependencies removed |
| TypeScript | Passed for frontend/shared code and Worker using Cloudflare runtime types |
| Production frontend build | Passed; configuration extraction changes the JS bundle; CSS hash and local Persian fonts remain unchanged |
| Wrangler compatibility / config | `npm run deploy:check` passed; Wrangler 4.171.1 bundled the Worker and recognized Static Assets and native rate-limit bindings; no upload/deploy |
| Worker size | Dry run after configuration extraction: 812.18 KiB uncompressed, 128.74 KiB gzip |
| Automated API/validation/Brevo/configuration tests | **35 passed**, Vitest 5.1.2; all Brevo requests mocked |
| Native workerd compatibility | `npm run test:production` passed with local workerd 1.20261203.1 |
| Existing UI tests | **2 passed** in installed Edge through Playwright 1.65.2 |
| Dependency audit | `npm audit` reported **0 vulnerabilities** |
| Questionnaire preservation | Default configuration compared against a fixture captured before extraction: all twelve sections, 59 base questions and the conditional other-goal field retain their content/options/order |
| Frontend credentials | Production smoke scans JS/CSS for server variable names, recipient addresses and test-secret sentinel; no matches |
| Git (at migration verification) | Existing history/origin retained; migration was an uncommitted working-tree change; no push or deploy |

## Additional reusable-configuration verification

Seven new tests in `tests/project-config.test.tsx` pass. They verify the default config against a pre-extraction golden fixture, server-render both the default and a second form, validate unrelated field IDs and conditional/required checkbox behavior, clear hidden answers, generate safe complete HTML/text email with a different subject/summary, and submit the alternative form through the same Worker to mocked Brevo. Browser tests still pass for default review/edit/confirmation/failure/retry. No CSS, runtime dependency, Wrangler configuration, secrets scheme or deployment architecture changes were needed for this extraction; the existing migration work was preserved. See [configuration guide](docs/form-configuration.md) for the exact scope and future-project procedure.

The engine is reusable for configuration-defined forms using the supported controls and simple conditions. Uploads, complex conditional logic, other locales and simultaneous tenant routing are outside this scope. No real email or remote CPU-budget verification was added by this refactor.

## API and email tests

- Every required field tested individually; Persian phone digits, consultation choices, conditional other-goal validation, invalid field types/options, unknown fields, duplicate selections and length limits.
- Exact existing Persian email subject, project name, representative/company/contact details, Tehran-local submission time, RTL HTML and plain-text bodies, all section/question labels, empty optional answers, conditional other text and safe HTML encoding.
- Safe parsing of multiple recipients, duplicate removal, adding a third recipient without business-code edits, rejection of empty addresses, invalid sender and CRLF/header injection.
- Fixed HTTPS Brevo endpoint, server-only api-key header, both configured recipients in a single request and both content formats. The submission UUID is the provider idempotency key; the normalization fix above now trims and lowercases it before validation and use.
- No success while provider response is pending; success requires 201 and nonempty messageId. HTTP 400/401/402/403/429/500/503, invalid JSON, missing messageId, unexpected success status, timeout/network error, retry and provider duplicate error are covered. Provider bodies/secrets are not exposed.
- In-isolate simultaneous/repeated submission behavior, changed-answer conflict, cache expiry, honeypot, required confirmation, arbitrary-recipient rejection, content type, malformed JSON, actual byte-size limit with missing/lying Content-Length, native limiter invocation, Retry-After, fail-closed missing limiter, Origin/Fetch-Metadata checks, rejected preflight, health, API 404 and security headers.

## Local native runtime smoke

Wrangler starts an actual local workerd service with production-built assets, deliberately empty email credentials and local-only bindings. The test requests the home HTML and bundled JS, checks CSP, tests JSON API 404 independently from missing-page 404, required-input validation, cross-origin rejection and repeated requests against the actual Cloudflare rate-limit binding. Nothing in this test can send a valid Brevo email. The first test harness attempt used Wrangler's placeholder request hostname, which triggered the HTTPS redirect; the harness was corrected to use the actual loopback URL. A later repeated run stalled during harness startup; that test process was stopped and the harness now explicitly forces local mode, disables dev registry/watch and applies request timeouts. The final run passed in 8.65 seconds. Wrangler metrics are disabled in the project configuration.

## Browser checks

Existing tests passed without changes: widths 360/390/768/1024/1440, RTL, no page overflow, no browser runtime errors; empty-form validation/focus; all required fields; conditional other text; full review and editing; final confirmation; failed send with preserved answers; retry with the same UUID; success; no localStorage/sessionStorage. API responses in the browser test are mocked; backend behavior is tested separately. The interface and questionnaire implementation were not redesigned or rewritten.

## Remaining production checks

- Creating/approving the Brevo account, sender verification, creating a real API key, Cloudflare OAuth/secrets and deployment require the owner. No real provider acceptance, inbox delivery or public URL is claimed.
- Cloudflare Free's actual 10ms CPU budget, regional behavior, quota consumption and provider policies require testing in the deployed Free account. Local workerd compatibility is not evidence of remote CPU usage or account activation.
- Brevo acceptance does not confirm eventual delivery to each mailbox. Check both inboxes/spam and Brevo Transactional logs, including bounces/blocked recipients. HTML email rendering in actual mail clients, Safari/Firefox, physical mobile devices and screen-reader software remain untested.
- Rate limiting is approximate/per location. Dedupe cache is per isolate and ephemeral; Brevo's documented idempotency window is 30 minutes. Global exactly-once or a strict global daily quota is not provided without persistent infrastructure. Ambiguous provider duplicates remain errors, not invented success.
- Source docs for free quotas: [Cloudflare pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [Brevo pricing](https://www.brevo.com/pricing/), checked 7 December 2026. No unlimited-use or permanent-service guarantee is made.
- Initial dependency download had ECONNRESET; retry succeeded. Vite still emits nonfatal upstream Zod annotation warnings; build completes.

Reproduce: `npm ci`, `npm run check`, `npm test`, `npm run build`, `npm run deploy:check`, `npm run test:production`, then `npm run test:ui` (or installed Edge as documented in README).
