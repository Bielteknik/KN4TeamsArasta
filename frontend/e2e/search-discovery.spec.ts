import { test, expect } from '@playwright/test';

const CUSTOMER_EMAIL = process.env.E2E_CUSTOMER_EMAIL ?? '';
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD ?? '';
const RUN_ID = process.env.E2E_RUN_ID ?? '00000000';

test.describe('PHASE 09.5.4 — Search & Discovery E2E', () => {
  test('Header Search Modal, Suggestions, Search Results Page, Filters, History & Mobile', async ({
    browser,
  }) => {
    test.skip(!CUSTOMER_EMAIL || !TEST_PASSWORD, 'E2E customer credentials not provided.');

    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    // 1. Login via AccountModal so search history is also saved to backend
    await page.goto('/');
    await page.getByRole('button', { name: /Hesabım menüsünü aç/i }).click();
    await page.getByRole('menuitem', { name: /Oturum \/ Giriş Yap/i }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder('E-posta adresiniz').fill(CUSTOMER_EMAIL);
    await dialog.getByPlaceholder('Parola').fill(TEST_PASSWORD);
    const [loginRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/auth/login') && r.request().method() === 'POST'),
      dialog.getByRole('button', { name: 'Giriş Yap' }).click(),
    ]);
    expect(loginRes.status()).toBe(200);
    await dialog.getByRole('button', { name: /Pencereyi kapat/i }).click();

    // 2. Open Header Search Modal & verify debounced backend search + suggestions
    await page.getByRole('button', { name: /^Ara$/i }).click();
    const searchDialog = page.getByRole('dialog', { name: /ARASTA Arama ve Keşif/i });
    await expect(searchDialog).toBeVisible();

    const searchInput = searchDialog.getByPlaceholder(/Ürün, zanaat, malzeme/i);
    const [searchRes] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/public/search?') && r.request().method() === 'GET'
      ),
      searchInput.fill(`İznik ${RUN_ID}`),
    ]);
    expect(searchRes.status()).toBe(200);

    await expect(searchDialog.getByText(`[TEST] Yayında İznik Kase ${RUN_ID}`).first()).toBeVisible();
    await expect(searchDialog.getByText(`[TEST] Taslak İznik Kase ${RUN_ID}`)).toHaveCount(0);

    // 3. Submit full search -> /arama (SearchResultsPage)
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/account/search-history') && r.request().method() === 'POST'),
      searchDialog.getByRole('button', { name: /^Ara$/i }).click(),
    ]);

    await expect(page.getByRole('heading', { name: /arama sonuçları/i })).toBeVisible();
    await expect(page.getByText(`[TEST] Yayında İznik Kase ${RUN_ID}`).first()).toBeVisible();

    // 4. Scope tab filter (Ürünler) + Sort (Fiyat: Düşükten Yükseğe)
    await page.getByRole('tab', { name: /Ürünler/i }).click();
    const sortSelect = page.locator('#search-sort-select');
    if (await sortSelect.isVisible()) {
      await sortSelect.selectOption('price-asc');
    }

    // 5. Clear search on /arama -> verify saved search history term appears
    await page.getByRole('button', { name: /Aramayı temizle/i }).first().click();
    await expect(page.getByText(`İznik ${RUN_ID}`).first()).toBeVisible();

    // 6. Mobile responsive check (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(overflow).toBe(false);

    await context.close();
    const fatalErrors = consoleErrors.filter((e) => /hydration|TypeError|ReferenceError/i.test(e));
    expect(fatalErrors).toEqual([]);
  });
});
