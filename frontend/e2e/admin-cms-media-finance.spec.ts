import { test, expect } from '@playwright/test';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5132/api/v1';
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? '';
const EDITOR_EMAIL = process.env.E2E_EDITOR_EMAIL ?? '';
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD ?? '';
const RUN_ID = process.env.E2E_RUN_ID ?? '00000000';

test.describe('PHASE 09.4.4 — Admin CMS, Media & Finance Integration E2E', () => {
  test('CMS CRUD/Publish/Revisions, Media Unconfigured Error, Finance Overview/Period/Reconciliation & RBAC', async ({
    browser,
  }) => {
    test.skip(!ADMIN_EMAIL || !EDITOR_EMAIL || !TEST_PASSWORD, 'E2E admin/editor credentials not provided.');

    const adminContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await adminContext.newPage();
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    // 1. Admin Login (/yonetim)
    await page.goto('/yonetim');
    await page.locator('#admin-email-input').fill(ADMIN_EMAIL);
    await page.locator('#admin-password-input').fill(TEST_PASSWORD);
    const [loginRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/auth/login') && r.request().method() === 'POST'),
      page.getByRole('button', { name: /Yönetim Merkezine Gir/i }).click(),
    ]);
    expect(loginRes.status()).toBe(200);

    // 2. CMS Content Create -> InReview -> Approved -> Published -> Revisions -> Preview
    await page.getByRole('button', { name: /İçerik Yönetimi/i }).first().click();
    await page.getByRole('button', { name: /Yeni İçerik/i }).click();
    const storyTitle = `[TEST] CMS Hikaye ${RUN_ID}`;
    await page.locator('form input[required]').first().fill(storyTitle);
    await page.locator('form textarea[required]').first().fill('Playwright E2E CMS gövde içeriği.');

    const [cmsCreateRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/admin/cms/content') && r.request().method() === 'POST'),
      page.getByRole('button', { name: /Taslak Oluştur/i }).click(),
    ]);
    expect(cmsCreateRes.status()).toBe(201);
    await expect(page.getByText(storyTitle)).toBeVisible();

    const row = page.locator('tr', { hasText: storyTitle });
    await row.getByRole('button', { name: /İncele/i }).click();
    await expect(row.getByText('InReview')).toBeVisible();
    await row.getByRole('button', { name: /Onayla/i }).click();
    await expect(row.getByText('Approved')).toBeVisible();
    await row.getByRole('button', { name: /Yayınla/i }).click();
    await expect(row.getByText('Published')).toBeVisible();

    await row.getByTitle('Revizyonlar').click();
    await expect(page.getByText('Revizyon #1')).toBeVisible();
    await page.getByRole('dialog', { name: 'Revizyon Geçmişi' }).getByRole('button').first().click();

    // 3. Media Library & Honest Unconfigured Upload Error
    await page.getByRole('button', { name: /Medya Kütüphanesi/i }).click();
    await expect(page.getByPlaceholder(/Medya ara/i)).toBeVisible();

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: `test-${RUN_ID}.png`,
      mimeType: 'image/png',
      buffer: Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
        0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
        0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
        0x08, 0x06, 0x00, 0x00,
      ]),
    });
    // Storage:Provider is Unconfigured in dev -> UI must honestly report upload failure, never fake success
    await expect(page.getByText(/yapılandırılmadığ|yapılandırılmamış|desteklenmiyor|object_storage_not_configured/i)).toBeVisible();

    // 4. Finance Overview, Payout Period, Reconciliation & Payouts List
    await page.getByRole('button', { name: /Finans ve Hakedişler/i }).first().click();
    await expect(page.getByText(/Toplam Tahsilat/i)).toBeVisible();
    await expect(page.getByText(/Banka & Ödeme Sınırı/i)).toBeVisible();

    await page.getByRole('button', { name: /Hakediş Dönemleri/i }).click();
    const periodCode = `PER-${RUN_ID}`.toUpperCase();
    await page.getByPlaceholder('2026-12-W4').fill(periodCode);
    const dtInputs = page.locator('input[type="datetime-local"]');
    await dtInputs.nth(0).fill('2026-12-01T00:00');
    await dtInputs.nth(1).fill('2026-12-31T23:59');
    await page.getByRole('button', { name: /Dönem Oluştur/i }).click();
    await expect(page.getByText(periodCode)).toBeVisible();

    await page.getByRole('button', { name: /Mutabakat Raporları/i }).click();
    const recCode = `REC-${RUN_ID}`.toUpperCase();
    await page.getByPlaceholder('REC-2026-12').fill(recCode);
    await page.getByRole('button', { name: /Mutabakat Çalıştır/i }).click();
    await expect(page.getByText(recCode)).toBeVisible();

    await page.getByRole('button', { name: /Üretici Hakedişleri/i }).click();
    await expect(page.getByPlaceholder('Üretici UUID')).toBeVisible();

    // Responsive mobile check (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(overflow).toBe(false);
    await adminContext.close();

    // 5. RBAC Unauthorized Check with ContentEditor trying Finance API
    const editorContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const ePage = await editorContext.newPage();
    await ePage.goto('/yonetim');
    await ePage.locator('#admin-email-input').fill(EDITOR_EMAIL);
    await ePage.locator('#admin-password-input').fill(TEST_PASSWORD);
    const [edLoginRes] = await Promise.all([
      ePage.waitForResponse((r) => r.url().includes('/auth/login') && r.request().method() === 'POST'),
      ePage.getByRole('button', { name: /Yönetim Merkezine Gir/i }).click(),
    ]);
    expect(edLoginRes.status()).toBe(200);
    const edLoginJson = (await edLoginRes.json()) as { accessToken: string };
    const forbiddenFinanceRes = await ePage.request.get(`${API_BASE}/admin/finance/overview`, {
      headers: { Authorization: `Bearer ${edLoginJson.accessToken}` },
    });
    expect(forbiddenFinanceRes.status()).toBe(403);
    await editorContext.close();

    const fatalErrors = consoleErrors.filter((e) => /hydration|TypeError|ReferenceError/i.test(e));
    expect(fatalErrors).toEqual([]);
  });
});
