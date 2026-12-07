import { test, expect } from '@playwright/test';
import { questions, CONFIRMATION, SUCCESS } from '../../shared/questionnaire';

test('RTL layout is readable without overflow on mobile, tablet and desktop', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 }); await page.goto('/'); await page.evaluate(() => document.fonts.ready);
    expect(await page.locator('html').getAttribute('dir')).toBe('rtl');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.getByRole('heading', { name: 'اطلاعات مجموعه', exact: true })).toBeVisible();
    if (width === 390 || width === 1440) {
      await page.screenshot({ path: `test-results/nexora-${width}.png` });
      await page.locator('#extras').scrollIntoViewIfNeeded();
      await page.screenshot({ path: `test-results/nexora-extras-${width}.png` });
    }
  }
  expect(errors).toEqual([]);
});

test('validation, conditional other, review, edit, failed send and retry preserve answers', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'مرور و تأیید پاسخ‌ها' }).click();
  await expect(page.locator('#company')).toBeFocused();
  await expect(page.locator('#company-error')).toBeVisible();
  for (const q of questions.filter(q => q.required)) {
    if (q.options) await page.locator(`input[name="${q.id}"]`).first().check();
    else await page.locator(`#${q.id}`).fill(q.id === 'email' ? 'client@example.com' : q.id === 'phone' ? '۰۹۱۲۳۴۵۶۷۸۹' : 'پاسخ آزمایشی');
  }
  await page.getByLabel('سایر موارد', { exact: true }).check(); await page.locator('#goals_other').fill('هدف تکمیلی');
  await page.getByRole('button', { name: 'مرور و تأیید پاسخ‌ها' }).click();
  await expect(page.getByRole('heading', { name: 'مرور و تأیید پاسخ‌ها' })).toBeFocused();
  await expect(page.getByText('هدف تکمیلی', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'ویرایش', exact: true }).first().click();
  await expect(page.locator('#company')).toHaveValue('پاسخ آزمایشی');
  await page.getByRole('button', { name: 'مرور و تأیید پاسخ‌ها' }).click();
  await page.getByRole('button', { name: 'ثبت و ارسال پاسخ‌ها' }).click();
  await expect(page.locator('#confirmation')).toBeFocused();
  await page.getByLabel(CONFIRMATION).check();
  let attempts = 0; const ids: string[] = [];
  await page.route('**/api/submit', async route => {
    const p = route.request().postDataJSON(); ids.push(p.submissionId); expect(p.answers.goals_other).toBe('هدف تکمیلی');
    attempts++;
    await route.fulfill({ status: attempts === 1 ? 502 : 200, contentType: 'application/json', body: JSON.stringify(attempts === 1 ? { message: 'ارسال ایمیل انجام نشد. دوباره تلاش کنید.' } : { ok: true, message: SUCCESS }) });
  });
  await page.getByRole('button', { name: 'ثبت و ارسال پاسخ‌ها' }).click();
  await expect(page.getByRole('alert')).toContainText('ارسال ایمیل انجام نشد');
  await expect(page.getByText('هدف تکمیلی', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'ثبت و ارسال پاسخ‌ها' }).click();
  await expect(page.getByRole('status')).toContainText(SUCCESS);
  expect(ids[0]).toBe(ids[1]);
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
});
