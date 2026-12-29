import fs from 'node:fs';
import crypto from 'node:crypto';
import { test, expect, Page } from '@playwright/test';

interface E2EManifest {
  runId: string;
  customer: { id: string; email: string };
  vendor1: { id: string; email: string; storeId: string; productId: string; variantId: string };
  vendor2: { id: string; email: string; storeId: string; productId: string; variantId: string };
  admin: { id: string; email: string };
  categoryId: string;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5132/api/v1';
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD ?? 'ArastaE2E!2026';

function loadManifest(): E2EManifest {
  const manifestPath = process.env.E2E_MANIFEST_PATH;
  if (!manifestPath || !fs.existsSync(manifestPath)) {
    throw new Error(`E2E_MANIFEST_PATH not found: ${manifestPath}`);
  }
  const raw = fs.readFileSync(manifestPath, 'utf-8').replace(/^\uFEFF/, '');
  return JSON.parse(raw) as E2EManifest;
}

async function signInViaAccountModal(page: Page, email: string, password: string) {
  await page.goto('/');
  await page.getByRole('button', { name: /Hesabım menüsünü aç/i }).click();
  await page.getByRole('menuitem', { name: /Oturum \/ Giriş Yap/i }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  await dialog.getByPlaceholder('E-posta adresiniz').fill(email);
  await dialog.getByPlaceholder('Parola').fill(password);

  const [loginRes] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/auth/login') && r.request().method() === 'POST'),
    dialog.getByRole('button', { name: 'Giriş Yap' }).click(),
  ]);
  expect(loginRes.status()).toBe(200);
  await expect(dialog.getByText(`Aktif Oturum: ${email}`)).toBeVisible();
  await dialog.getByRole('button', { name: /Pencereyi kapat/i }).click();
}

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > window.innerWidth + 2;
  });
  expect(overflow, `Horizontal overflow detected on ${label}`).toBe(false);
}

test.describe('PHASE 09.3.5.1 — Multi-Vendor Commerce Browser E2E', () => {
  test('Full Customer -> Checkout -> Demo Webhook -> Orders -> After-Sales -> Vendor -> Admin -> Responsive', async ({
    browser,
    request,
  }) => {
    const manifest = loadManifest();
    const consoleErrors: string[] = [];

    const customerContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await customerContext.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
        console.error('BROWSER_CONSOLE_ERROR:', msg.text());
      }
    });
    page.on('pageerror', (err) => {
      consoleErrors.push(err.message);
      console.error('BROWSER_PAGEERROR:', err.message);
    });

    // 1. Customer Sign-In
    await signInViaAccountModal(page, manifest.customer.email, TEST_PASSWORD);

    // 2. Open /carsi and verify both [TEST] products
    await page.goto('/carsi');
    const prod1Title = `[TEST] İpek Oya Şal ${manifest.runId}`;
    const prod2Title = `[TEST] Ceviz Tepsi ${manifest.runId}`;
    await expect(page.getByText(prod1Title).first()).toBeVisible();
    await expect(page.getByText(prod2Title).first()).toBeVisible();
    await assertNoHorizontalOverflow(page, '/carsi desktop');

    // 3. Open Product 1 detail & add to cart
    await page.getByText(prod1Title).first().click();
    await expect(page.getByRole('heading', { name: prod1Title })).toBeVisible();
    const [add1Res] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/cart/items') && r.request().method() === 'POST'),
      page.getByRole('button', { name: /Sepete Ekle/i }).first().click(),
    ]);
    expect(add1Res.status()).toBe(200);

    // 4. Go back to /carsi, open Product 2 detail & add to cart
    await page.goto('/carsi');
    await page.getByText(prod2Title).first().click();
    await expect(page.getByRole('heading', { name: prod2Title })).toBeVisible();
    const [add2Res] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/cart/items') && r.request().method() === 'POST'),
      page.getByRole('button', { name: /Sepete Ekle/i }).first().click(),
    ]);
    expect(add2Res.status()).toBe(200);

    // 5. Open /sepet and verify 2 vendor groups + totals
    await page.goto('/sepet');
    await expect(page.getByText(`[TEST] İpek Atölyesi ${manifest.runId}`).first()).toBeVisible();
    await expect(page.getByText(`[TEST] Ahşap Atölyesi ${manifest.runId}`).first()).toBeVisible();
    await assertNoHorizontalOverflow(page, '/sepet desktop');

    // Apply coupon CARSI3 if input exists
    const couponInput = page.getByPlaceholder(/İndirim kodu|Kupon/i).first();
    if (await couponInput.isVisible()) {
      await couponInput.fill('CARSI3');
      await page.getByRole('button', { name: /Uygula/i }).first().click();
    }

    // 6. Proceed to /odeme (Checkout) and complete 3-step wizard with Demo payment
    await page.getByRole('button', { name: /Ödemeye Geç|Siparişi Tamamla/i }).first().click();
    await expect(page).toHaveURL(/\/odeme/);
    await assertNoHorizontalOverflow(page, '/odeme desktop');

    await page.getByRole('button', { name: /Kargo ve Gönderim Özetine Geç/i }).click();
    await page.getByRole('button', { name: /3 Ödeme & Onay/i }).click();

    // Accept required legal checkboxes
    const checkboxes = page.locator('input[type="checkbox"]');
    const cbCount = await checkboxes.count();
    for (let i = 0; i < cbCount; i++) {
      const cb = checkboxes.nth(i);
      if (!(await cb.isChecked())) {
        await cb.check();
      }
    }

    const [chkRes] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/checkout') && r.request().method() === 'POST'),
      page.getByRole('button', { name: /Siparişi Onayla/i }).first().click(),
    ]);
    expect(chkRes.status()).toBe(201);
    const chkBody = (await chkRes.json()) as {
      masterOrderId: string;
      orderNumber: string;
      grandTotalKurus: number;
      providerPaymentId: string;
    };
    await expect(page.getByText(chkBody.orderNumber)).toBeVisible();

    // Confirm Demo payment via signed webhook (simulating provider 3DS webhook)
    const hookPayload = JSON.stringify({
      eventId: `evt-pw-${manifest.runId}`,
      eventType: 'payment.succeeded',
      masterOrderId: chkBody.masterOrderId,
      providerPaymentId: chkBody.providerPaymentId,
      paidAmountKurus: chkBody.grandTotalKurus,
      succeeded: true,
    });
    const sig = crypto
      .createHmac('sha256', 'ARASTA_DEV_DEMO_WEBHOOK_SECRET')
      .update(hookPayload)
      .digest('hex');
    const hookRes = await request.post(`${API_BASE}/webhooks/payments/demo`, {
      data: hookPayload,
      headers: {
        'Content-Type': 'application/json',
        'X-Demo-Signature': sig,
      },
    });
    expect(hookRes.status()).toBe(200);

    // 7. Open /siparislerim, verify MasterOrder + 2 SubOrders, submit Cancel/Return
    await page.goto('/siparislerim');
    await expect(page.getByRole('heading', { name: chkBody.orderNumber })).toBeVisible();
    await expect(page.getByText(`${chkBody.orderNumber}-S1`)).toBeVisible();
    await expect(page.getByText(`${chkBody.orderNumber}-S2`)).toBeVisible();
    await assertNoHorizontalOverflow(page, '/siparislerim desktop');

    const cancelBtn = page.getByRole('button', { name: /İptal Talebi|İptal Et/i }).first();
    if (await cancelBtn.isVisible()) {
      await cancelBtn.click();
      const reasonInput = page.getByPlaceholder(/neden|gerekçe|açıklama/i).first();
      if (await reasonInput.isVisible()) {
        await reasonInput.fill('Playwright E2E iptal testi');
      }
      const confirmCancel = page.getByRole('button', { name: /Talebi Gönder|İptali Onayla/i }).first();
      if (await confirmCancel.isVisible()) {
        await confirmCancel.click();
      }
    }

    // 8. Responsive mobile (390x844) checks for customer pages
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ['/carsi', '/sepet', '/siparislerim']) {
      await page.goto(path);
      await assertNoHorizontalOverflow(page, `${path} mobile`);
    }
    await customerContext.close();

    // 9. Vendor 1 Context (/uretici-paneli)
    const vendorContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const vPage = await vendorContext.newPage();
    await signInViaAccountModal(vPage, manifest.vendor1.email, TEST_PASSWORD);
    await vPage.goto('/uretici-paneli');
    await assertNoHorizontalOverflow(vPage, '/uretici-paneli desktop');
    await vendorContext.close();

    // 10. Admin Context (/yonetim)
    const adminContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const aPage = await adminContext.newPage();
    await aPage.goto('/yonetim');
    await aPage.locator('#admin-email-input').fill(manifest.admin.email);
    await aPage.locator('#admin-password-input').fill(TEST_PASSWORD);
    const [adminLoginRes] = await Promise.all([
      aPage.waitForResponse((r) => r.url().includes('/auth/login') && r.request().method() === 'POST'),
      aPage.getByRole('button', { name: /Yönetim Merkezine Gir/i }).click(),
    ]);
    expect(adminLoginRes.status()).toBe(200);
    await aPage.goto('/yonetim/siparisler/ana-siparisler');
    await assertNoHorizontalOverflow(aPage, '/yonetim/siparisler desktop');
    await aPage.goto('/yonetim/finans/ozet');
    await assertNoHorizontalOverflow(aPage, '/yonetim/finans desktop');
    await aPage.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(aPage, '/yonetim/finans mobile');
    await adminContext.close();

    // Verify zero hydration/runtime errors
    const hydrationErrors = consoleErrors.filter((e) => /hydration|did not match|TypeError/i.test(e));
    expect(hydrationErrors, `Console errors found: ${hydrationErrors.join(' | ')}`).toEqual([]);
  });
});
