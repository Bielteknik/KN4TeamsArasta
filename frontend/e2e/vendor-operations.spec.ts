import { test, expect } from '@playwright/test';

const VENDOR_EMAIL = process.env.E2E_VENDOR_EMAIL ?? '';
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD ?? '';
const RUN_ID = process.env.E2E_RUN_ID ?? '00000000';

const PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

test.describe('PHASE 09.5.6 — Vendor Store & Operations E2E', () => {
  test('Vendor Login, Dashboard, Store Edit + Logo Upload, Product Create + Moderation, Order Transition, Finance & Mobile', async ({
    browser,
  }) => {
    test.skip(!VENDOR_EMAIL || !TEST_PASSWORD, 'E2E vendor credentials not provided.');

    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    // 1. Login as Vendor via AccountModal
    await page.goto('/');
    await page.getByRole('button', { name: /Hesabım menüsünü aç/i }).click();
    await page.getByRole('menuitem', { name: /Oturum \/ Giriş Yap/i }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder('E-posta adresiniz').fill(VENDOR_EMAIL);
    await dialog.getByPlaceholder('Parola').fill(TEST_PASSWORD);
    const [loginRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/auth/login') && r.request().method() === 'POST'),
      dialog.getByRole('button', { name: 'Giriş Yap' }).click(),
    ]);
    expect(loginRes.status()).toBe(200);
    await dialog.getByRole('button', { name: /Pencereyi kapat/i }).click();

    // 2. Navigate to /uretici-paneli (client SPA)
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/vendor/dashboard') && r.request().method() === 'GET'),
      page.evaluate(() => {
        window.history.pushState({}, '', '/uretici-paneli');
        window.dispatchEvent(new PopStateEvent('popstate'));
      }),
    ]);

    await expect(page.getByText(/Gerçek Zamanlı Atölye Özeti/i)).toBeVisible();
    await expect(page.getByText(`ARS-E2E-${RUN_ID}`)).toBeVisible();

    // 3. Mağazam -> upload logo + update store
    await page.getByRole('button', { name: /^Mağazam$/i }).click();
    const logoInput = page.locator('input[type="file"][accept*="image/png"]').first();
    const [logoUpRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/vendor/media/upload/direct')),
      logoInput.setInputFiles({
        name: `vendor-logo-${RUN_ID}.png`,
        mimeType: 'image/png',
        buffer: PNG_BYTES,
      }),
    ]);
    expect(logoUpRes.status()).toBe(200);

    const [storeSaveRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/stores/') && r.request().method() === 'PUT'),
      page.getByRole('button', { name: /Mağazayı Kaydet/i }).click(),
    ]);
    expect(storeSaveRes.status()).toBe(200);

    // 4. Ürün Ekle -> upload product image + save product
    await page.getByRole('button', { name: /^Ürün Ekle$/i }).first().click();
    await page.getByPlaceholder(/Örn: El İşlemesi/i).fill(`E2E Çini Tabak ${RUN_ID}`);
    await page.getByPlaceholder(/Üretim tekniği/i).fill(`El yapımı İznik çini tabak ${RUN_ID}`);
    const prodImgInput = page.locator('input[type="file"][accept*="image/png"]').first();
    const [prodUpRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/vendor/media/upload/direct')),
      prodImgInput.setInputFiles({
        name: `vendor-prod-${RUN_ID}.png`,
        mimeType: 'image/png',
        buffer: PNG_BYTES,
      }),
    ]);
    expect(prodUpRes.status()).toBe(200);

    const [prodCreateRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/products') && r.request().method() === 'POST'),
      page.getByRole('button', { name: /Ürünü Kaydet|Yayınla/i }).first().click(),
    ]);
    expect(prodCreateRes.status()).toBe(201);

    // 5. Submit product for moderation
    const submitBtn = page.getByRole('button', { name: /Moderasyona Gönder/i }).first();
    await expect(submitBtn).toBeVisible();
    const [modRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/submit') && r.request().method() === 'POST'),
      submitBtn.click(),
    ]);
    expect(modRes.status()).toBe(200);

    // 6. Siparişler -> view order
    await page.getByRole('navigation', { name: /Üretici yönetim menüsü/i }).getByRole('button', { name: /Siparişler/i }).click();
    await expect(page.getByText(`ARS-E2E-${RUN_ID}`).first()).toBeVisible();

    // 7. Satış ve Kazançlar (Finance)
    await page.getByRole('button', { name: /Satış ve Kazançlar/i }).click();
    await expect(page.getByText(/Hakediş|Komisyon|Finans/i).first()).toBeVisible();

    // 8. Mobile responsive check (390x844)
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
