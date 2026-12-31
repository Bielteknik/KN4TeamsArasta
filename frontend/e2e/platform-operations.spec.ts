import { test, expect } from '@playwright/test';

const OWNER_EMAIL = process.env.E2E_OWNER_EMAIL ?? '';
const ANALYST_EMAIL = process.env.E2E_ANALYST_EMAIL ?? '';
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD ?? '';
const RUN_ID = process.env.E2E_RUN_ID ?? '00000000';

test.describe('PHASE 09.5.7 — Platform Admin Operations E2E', () => {
  test('PlatformOwner Moderation, Categories, Campaigns, Support, Reports & Unauthorized Role Check', async ({
    browser,
  }) => {
    test.skip(!OWNER_EMAIL || !ANALYST_EMAIL || !TEST_PASSWORD, 'E2E admin credentials not provided.');

    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    // 1. PlatformOwner login on /yonetim
    await page.goto('/yonetim');
    await page.getByPlaceholder('ad.soyad@arasta.org.tr').fill(OWNER_EMAIL);
    await page.getByPlaceholder('Parolanızı girin').fill(TEST_PASSWORD);
    const [loginRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/auth/login') && r.request().method() === 'POST'),
      page.getByRole('button', { name: /Platform Sahibi Olarak Yönetim Merkezine Gir/i }).click(),
    ]);
    expect(loginRes.status()).toBe(200);

    // 2. Dashboard reports on Genel Bakış
    await expect(page.getByText(/Platform Raporları ve Analitik \(Backend\)/i)).toBeVisible();

    // 3. Üreticiler -> approve pending store
    await page.getByRole('navigation', { name: /Platform yönetim menüsü/i }).getByRole('button', { name: /^Üreticiler/i }).first().click();
    await expect(page.getByText(`[TEST] PO Mağaza ${RUN_ID}`)).toBeVisible();
    const storeRow = page.getByText(`[TEST] PO Mağaza ${RUN_ID}`).locator('..').locator('..');
    const [modStoreRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/admin/moderation/stores/') && r.request().method() === 'POST'),
      storeRow.getByRole('button', { name: /Onayla/i }).click(),
    ]);
    expect(modStoreRes.status()).toBe(200);

    // 4. Ürünler -> approve pending product
    await page.getByRole('navigation', { name: /Platform yönetim menüsü/i }).getByRole('button', { name: /^Ürünler/i }).first().click();
    await expect(page.getByText(`[TEST] PO Ürün ${RUN_ID}`)).toBeVisible();
    const prodRow = page.getByText(`[TEST] PO Ürün ${RUN_ID}`).locator('..').locator('..');
    const [modProdRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/admin/moderation/products/') && r.request().method() === 'POST'),
      prodRow.getByRole('button', { name: /Onayla ve Yayınla/i }).click(),
    ]);
    expect(modProdRes.status()).toBe(200);

    // 5. Kampanyalar -> create campaign coupon
    await page.getByRole('navigation', { name: /Platform yönetim menüsü/i }).getByRole('button', { name: /Kampanyalar/i }).first().click();
    await page.getByPlaceholder('ARASTA15').fill(`PO${RUN_ID}`);
    await page.getByPlaceholder('Kış Zanaat İndirimi').fill(`E2E Kampanya ${RUN_ID}`);
    const [campRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/admin/campaigns') && r.request().method() === 'POST'),
      page.getByRole('button', { name: /Kupon Oluştur/i }).click(),
    ]);
    expect(campRes.status()).toBe(201);
    await expect(page.getByText(`PO${RUN_ID.toUpperCase()}`)).toBeVisible();

    // 6. Mesajlar ve Destek -> reply to seeded ticket
    await page.getByRole('navigation', { name: /Platform yönetim menüsü/i }).getByRole('button', { name: /Mesajlar ve Destek/i }).first().click();
    await expect(page.getByText(`PO Destek ${RUN_ID}`).first()).toBeVisible();
    await page.getByPlaceholder(/Destek yanıtı yazın/i).fill(`Yanıt ${RUN_ID}`);
    const [replyRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/admin/support/tickets/') && r.url().includes('/reply')),
      page.getByRole('button', { name: /Yanıtla/i }).click(),
    ]);
    expect(replyRes.status()).toBe(200);
    await expect(page.getByText(`Yanıt ${RUN_ID}`)).toBeVisible();

    // 7. Mobile responsive check (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(overflow).toBe(false);
    await context.close();

    // 8. Unauthorized role check (ReportingAnalyst cannot access Kampanyalar)
    const unauthCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const unauthPage = await unauthCtx.newPage();
    await unauthPage.goto('/yonetim');
    await unauthPage.getByRole('button', { name: /Raporlama Yetkilisi/i }).click();
    await unauthPage.getByPlaceholder('ad.soyad@arasta.org.tr').fill(ANALYST_EMAIL);
    await unauthPage.getByPlaceholder('Parolanızı girin').fill(TEST_PASSWORD);
    const [aLoginRes] = await Promise.all([
      unauthPage.waitForResponse((r) => r.url().includes('/auth/login') && r.request().method() === 'POST'),
      unauthPage.getByRole('button', { name: /Yönetim Merkezine Gir/i }).click(),
    ]);
    expect(aLoginRes.status()).toBe(200);

    // Direct navigation to /yonetim/kampanyalar should show permission denied gate
    await unauthPage.evaluate(() => {
      window.history.pushState({}, '', '/yonetim/kampanyalar');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(unauthPage.getByText(/Bu Modüle Erişim Yetkiniz Bulunmuyor/i)).toBeVisible();
    await unauthCtx.close();

    const fatalErrors = consoleErrors.filter((e) => /hydration|TypeError|ReferenceError/i.test(e));
    expect(fatalErrors).toEqual([]);
  });
});
