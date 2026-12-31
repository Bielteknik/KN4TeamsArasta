import { test, expect } from '@playwright/test';

const CUSTOMER_EMAIL = process.env.E2E_CUSTOMER_EMAIL ?? '';
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD ?? '';
const RUN_ID = process.env.E2E_RUN_ID ?? '00000000';

test.describe('PHASE 09.5.8 — Customer Experience, Account Center & Support E2E', () => {
  test('Profile Phone, Support Ticket Create/Reply, Orders/After-Sales & Mobile 390x844', async ({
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

    // 2. Navigate to /hesabim
    await page.evaluate(() => {
      window.history.pushState({}, '', '/hesabim');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });

    // 3. Profile tab: verify email & SMS closed copy
    await page.getByRole('button', { name: /Profil Bilgilerim/i }).click();
    await expect(page.getByText(CUSTOMER_EMAIL).first()).toBeVisible();
    await expect(page.getByText(/SMS: Kapalı/i).first()).toBeVisible();

    // 4. Support Center tab (/hesabim/destek): create ticket & reply
    await page.getByRole('button', { name: /Destek Taleplerim/i }).click();
    await expect(page.getByText(/Müşteri Destek Merkezi/i)).toBeVisible();
    await page.getByRole('button', { name: /Yeni Destek Talebi/i }).click();
    await page.getByPlaceholder(/Örn: Teslimat tarihi hakkında bilgi/i).fill(`E2E Destek ${RUN_ID}`);
    await page
      .getByPlaceholder(/Yaşadığınız durumu veya sorunuzu kısaca açıklayın/i)
      .fill(`Playwright destek talebi ${RUN_ID}`);

    const [createRes] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/account/support/tickets') && r.request().method() === 'POST'
      ),
      page.getByRole('button', { name: /Talebi Gönder/i }).click(),
    ]);
    expect(createRes.status()).toBe(201);
    await expect(page.getByText(`E2E Destek ${RUN_ID}`).first()).toBeVisible();

    // Reply to created ticket
    await page
      .getByPlaceholder(/Destek ekibine yanıtınızı yazın/i)
      .fill(`Ek mesaj ${RUN_ID}`);
    const [replyRes] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes('/account/support/tickets/') &&
          r.url().includes('/reply') &&
          r.request().method() === 'POST'
      ),
      page.getByRole('button', { name: /Yanıt Gönder/i }).click(),
    ]);
    expect(replyRes.status()).toBe(200);
    await expect(page.getByText(`Ek mesaj ${RUN_ID}`).first()).toBeVisible();

    // 5. After-sales & Settings & Notifications honest notes
    await page.getByRole('button', { name: /İade ve İptal/i }).click();
    await expect(page.getByText(/Demo ödeme sağlayıcısı/i)).toBeVisible();

    await page.getByRole('button', { name: /Bildirimler/i }).first().click();
    await expect(page.getByText(/in_app_only/i)).toBeVisible();

    await page.getByRole('button', { name: /Hesap Ayarları/i }).click();
    await expect(page.getByText(/SMS gönderimi ve SMS doğrulaması kapalıdır/i)).toBeVisible();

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
