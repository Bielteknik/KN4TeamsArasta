import { test, expect } from '@playwright/test';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5132/api/v1';
const CUSTOMER_EMAIL = process.env.E2E_CUSTOMER_EMAIL ?? '';
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD ?? '';
const RUN_ID = process.env.E2E_RUN_ID ?? '00000000';

test.describe('PHASE 09.5.3 — Customer Account, Addresses, Favorites, Messages & Notifications E2E', () => {
  test('Profile, Address, Favorites, Messages, Notifications & Mobile Responsive', async ({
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

    // 1. Login via AccountModal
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

    // 2. Navigate to /hesabim (client SPA)
    await page.evaluate(() => {
      window.history.pushState({}, '', '/hesabim');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });

    // Profile tab
    await page.getByRole('button', { name: /Profil Bilgilerim/i }).click();
    await expect(page.getByText(CUSTOMER_EMAIL).first()).toBeVisible();

    // Addresses tab -> create address
    await page.getByRole('button', { name: /Adreslerim/i }).click();
    await page.getByRole('button', { name: /Yeni Adres Ekle/i }).click();
    await page.getByPlaceholder(/Örn: Ev Adresi/i).fill(`Ev ${RUN_ID}`);
    await page.getByPlaceholder(/0532 418 72 90/i).fill('05321234567');
    await page.locator('label', { hasText: /İlçe/i }).locator('..').locator('input').fill('Konak');
    await page.getByPlaceholder(/Mahalle, sokak, bina/i).fill('Alsancak Mah. Kıbrıs Şehitleri No:10');
    const [addrRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/account/addresses') && r.request().method() === 'POST'),
      page.getByRole('button', { name: /Adresi Kaydet/i }).click(),
    ]);
    expect(addrRes.status()).toBe(201);
    await expect(page.getByRole('heading', { name: `Ev ${RUN_ID}` })).toBeVisible();

    // Messages tab -> reply to seeded thread
    await page.getByRole('button', { name: /Mesajlarım/i }).click();
    await expect(page.getByText(/Merhaba, stok durumu nedir/i).first()).toBeVisible();
    await page.getByPlaceholder(/Üreticiye .*mesaj yazın/i).fill(`Playwright yanıt ${RUN_ID}`);
    const [msgRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/account/messages/') && r.url().includes('/reply')),
      page.getByRole('button', { name: /Mesaj gönder/i }).click(),
    ]);
    expect(msgRes.status()).toBe(200);
    await expect(page.getByText(`Playwright yanıt ${RUN_ID}`).first()).toBeVisible();

    // Notifications tab -> mark all read
    await page.getByRole('button', { name: /Bildirimler/i }).first().click();
    const markAllBtn = page.getByRole('button', { name: /Tümünü Okundu İşaretle/i });
    if (await markAllBtn.isVisible()) {
      await markAllBtn.click();
    }

    // Favorites tab
    await page.getByRole('button', { name: /Favorilerim/i }).click();
    await expect(page.getByText(`[TEST] Fav Ürün ${RUN_ID}`).first()).toBeVisible();

    // Mobile responsive check (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(overflow).toBe(false);

    await context.close();
    const fatalErrors = consoleErrors.filter((e) => /hydration|TypeError|ReferenceError/i.test(e));
    expect(fatalErrors).toEqual([]);
  });
});
