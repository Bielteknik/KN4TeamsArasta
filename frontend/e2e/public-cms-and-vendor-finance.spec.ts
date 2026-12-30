import { test, expect } from '@playwright/test';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5132/api/v1';
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? '';
const VENDOR_EMAIL = process.env.E2E_VENDOR_EMAIL ?? '';
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD ?? '';
const RUN_ID = process.env.E2E_RUN_ID ?? '00000000';

test.describe('PHASE 09.5.2 — Public CMS & Vendor Finance Backend Integration', () => {
  test('Public CMS shows only Published stories (hides Draft) & Vendor Finance uses real API with empty state and 403 admin guard', async ({
    browser,
    request,
  }) => {
    test.skip(!ADMIN_EMAIL || !VENDOR_EMAIL || !TEST_PASSWORD, 'E2E credentials not provided.');

    // 1. Seed Published & Draft CMS Story via Admin API
    const adminLoginRes = await request.post(`${API_BASE}/auth/login`, {
      data: { email: ADMIN_EMAIL, password: TEST_PASSWORD },
    });
    expect(adminLoginRes.status()).toBe(200);
    const { accessToken: adminToken } = (await adminLoginRes.json()) as { accessToken: string };

    const pubTitle = `[TEST] Yayınlı Hikaye ${RUN_ID}`;
    const pubSlug = `test-yayinli-hikaye-${RUN_ID}`;
    const draftTitle = `[TEST] Taslak Hikaye ${RUN_ID}`;
    const draftSlug = `test-taslak-hikaye-${RUN_ID}`;

    const createPub = await request.post(`${API_BASE}/admin/cms/content`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: {
        contentType: 2, // Story
        title: pubTitle,
        slug: pubSlug,
        summary: 'Yayınlı hikâye özeti.',
        content: 'Yayınlı hikâye gövde metni.',
      },
    });
    expect(createPub.status()).toBe(201);
    const pubCreated = (await createPub.json()) as { id: string };

    await request.post(`${API_BASE}/admin/cms/content/${pubCreated.id}/transition`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { nextStatus: 1 },
    });
    await request.post(`${API_BASE}/admin/cms/content/${pubCreated.id}/transition`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { nextStatus: 2 },
    });
    await request.post(`${API_BASE}/admin/cms/content/${pubCreated.id}/transition`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { nextStatus: 3 },
    });

    const createDraft = await request.post(`${API_BASE}/admin/cms/content`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: {
        contentType: 2, // Story
        title: draftTitle,
        slug: draftSlug,
        summary: 'Taslak özeti.',
        content: 'Taslak gövde metni.',
      },
    });
    expect(createDraft.status()).toBe(201);

    // Draft must return 404 on Public API
    const draftPublicRes = await request.get(`${API_BASE}/public/cms/content/${draftSlug}`);
    expect(draftPublicRes.status()).toBe(404);

    // 2. Public Storefront Browser Check
    const publicContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await publicContext.newPage();
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/hikayeler');
    await expect(page.getByText(pubTitle).first()).toBeVisible();
    await expect(page.getByText(draftTitle)).toHaveCount(0);

    // Mobile responsive check
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(overflow).toBe(false);
    await publicContext.close();

    // 3. Vendor Finance Panel Check
    const vendorContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const vPage = await vendorContext.newPage();
    await vPage.goto('/');
    await vPage.getByRole('button', { name: /Hesabım menüsünü aç/i }).click();
    await vPage.getByRole('menuitem', { name: /Oturum \/ Giriş Yap/i }).click();
    const dialog = vPage.getByRole('dialog');
    await dialog.getByPlaceholder('E-posta adresiniz').fill(VENDOR_EMAIL);
    await dialog.getByPlaceholder('Parola').fill(TEST_PASSWORD);
    const [vLoginRes] = await Promise.all([
      vPage.waitForResponse((r) => r.url().includes('/auth/login') && r.request().method() === 'POST'),
      dialog.getByRole('button', { name: 'Giriş Yap' }).click(),
    ]);
    expect(vLoginRes.status()).toBe(200);
    const { accessToken: vendorToken } = (await vLoginRes.json()) as { accessToken: string };
    await dialog.getByRole('button', { name: /Pencereyi kapat/i }).click();

    await vPage.evaluate(() => {
      window.history.pushState({}, '', '/uretici-paneli');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await vPage.getByRole('button', { name: /Satış ve Kazançlar/i }).first().click();
    await expect(vPage.getByText('Üretici Finans & Hakediş Özeti')).toBeVisible();
    await expect(vPage.getByText(/henüz oluşturulmuş hakediş kaydı bulunmuyor/i)).toBeVisible();

    // Vendor cannot access admin finance API (403)
    const adminFinanceAttempt = await vPage.request.get(`${API_BASE}/admin/finance/overview`, {
      headers: { Authorization: `Bearer ${vendorToken}` },
    });
    expect(adminFinanceAttempt.status()).toBe(403);
    await vendorContext.close();

    const fatalErrors = consoleErrors.filter((e) => /hydration|TypeError|ReferenceError/i.test(e));
    expect(fatalErrors).toEqual([]);
  });
});
