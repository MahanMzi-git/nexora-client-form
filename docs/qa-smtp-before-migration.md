# Historical verification: SMTP version before Workers migration

These are the recorded checks for the old implementation, not test claims for the current Worker. See [current QA](../QA.md).

# Verification — 7 December 2026

All results below were observed locally; no real SMTP credentials were provided.

| Check | Result |
| --- | --- |
| Dependency install and lockfile | Passed; `package-lock.json` generated |
| TypeScript frontend/shared/backend | Passed, `npm run check` as part of final build |
| Production frontend and backend compilation | Passed, `npm run build` |
| Backend/validation/mail tests | 12 passed on Vitest 5.1.2 |
| Browser tests | 2 passed in installed Microsoft Edge, Playwright 1.65.2 |
| Express production smoke | Passed: HTML, JS asset, health, API 404, Helmet CSP |
| Client bundle inspection | Passed: no SMTP variable names, recipient addresses or test secret sentinel |
| Dependency audit after updates | 0 vulnerabilities reported by npm |
| Missing SMTP startup configuration | Startup correctly exited with Persian configuration error |
| Mechanical design scan | No findings from the Impeccable source detector |
| Git whitespace check | Passed; no commits, remote changes or pushes performed |

## Backend coverage

Required answers tested individually; email/phone/option types, consultation answers and Persian phone digits; conditional other-goal text; duplicate checkbox and unknown-field rejection; honeypot; rate limits; malformed JSON; 128KB body limit; mandatory confirmation; arbitrary-recipient rejection; safe HTML encoding; every section and question in HTML/plain-text email; empty optional answers; both intended recipients; Nodemailer JSON message generation; SMTP failure; partial acceptance and retry to remaining recipients; repeated and concurrent submission protection.

## Rendered browser review

Widths: 360, 390, 768, 1024 and 1440 CSS pixels, 900px viewport height. All passed the page overflow check. Desktop and mobile screenshots of the opening form and supplementary feature controls were visually inspected. Native controls, local Persian font, right-to-left text, section hierarchy, wrapping and sidebar/mobile index were reviewed. Input borders were strengthened to 3.40:1 against white; secondary text 5.46:1 and placeholders 4.64:1.

The complete interaction test covers empty-form errors and focus, filling required answers, conditional other-goal text, full review, section editing, required confirmation, failed API submission with answers preserved, retry with the same ID, successful confirmation and no local/session storage use. API responses in this browser test are mocked; actual Express route tests exercise the backend separately.

Reproduce with `npm test`, `npm run build`, `npm run test:production`, then `$env:PLAYWRIGHT_CHANNEL='msedge'; npm run test:ui` in PowerShell. Otherwise install Chromium using `npx playwright install chromium` and run `npm run test:ui` without that environment override. Screenshots are generated under ignored `test-results/`.

## Remaining external verification

- Real Gmail/SMTP authentication and mailbox delivery to both recipients require the sender's credentials. Acceptance by SMTP does not prove eventual inbox delivery or prevent later bounces.
- No Render service or public URL has been created. Deployment requires the user's hosting account, SMTP-capable plan, environment variables and repository publication. Free Render blocks SMTP ports; the provided Blueprint uses Starter.
- Duplicate protection and rate limiting are in memory for one Node instance. They do not survive process restarts or coordinate multiple replicas.
- Firefox, Safari, real mobile devices, screen-reader software and mailbox-client visual rendering have not been tested. HTML email structure and escaping were tested with mocks; screenshots cover the web form.
- Vite prints harmless Rollup annotation warnings in upstream Zod code; both final builds completed successfully.
- Initial restricted-shell npm/esbuild attempts were blocked by the environment; authorized runs completed. Initial browser run lacked bundled Chromium; final browser checks used installed Edge successfully.
