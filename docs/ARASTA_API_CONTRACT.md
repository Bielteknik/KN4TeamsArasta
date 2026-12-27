# ARASTA — ASP.NET Core (.NET 10) REST API v1 Sözleşmesi

**Taban Yol:** `/api/v1`  
**Ön Yüz Sözleşme Kaynağı:** `IAdminBackendService`, `ApiProblemDetails`, `PagedQuery`, `PagedResponse<T>`, `MutationRequestMeta` (`src/types/admin.ts`), `PaymentProviderAdapter` (`src/services/paymentAdapter.ts`)  
**Standart Başlıklar:**
- `Authorization: Bearer <jwt>`
- `X-Correlation-Id: <uuid>` (her yanıtta geri döner)
- `Idempotency-Key: <string>` (ödeme, checkout, iptal/iade, finansal mutasyonlarda zorunlu)
- `If-Match: "<rowVersion>"` (eşzamanlılık çakışması koruması; `409 CONCURRENCY_CONFLICT`)

---

## 1. Standart Sayfalama ve RFC 9457 Hata Sözleşmesi

### Sayfalı Sorgu (`PagedQuery`) ve Yanıt (`PagedResponse<T>`)
```json
// GET /api/v1/admin/orders?page=1&pageSize=20&search=ARS-2026&sortBy=createdAtUtc&sortDir=desc
{
  "items": [ /* T[] */ ],
  "page": 1,
  "pageSize": 20,
  "totalCount": 142,
  "totalPages": 8
}
```

### Standart Hata Modeli (`ApiProblemDetails`)
| HTTP | `code` (`ApiErrorCode`) | Kullanım Yeri |
| :---: | :--- | :--- |
| `401` | `UNAUTHORIZED` | Geçersiz/süresi dolmuş JWT veya pasif oturum |
| `403` | `FORBIDDEN` | RBAC modül/aksiyon ihlali, rol hiyerarşisi ihlali, kiracı (`store_id` / `customer_id`) ihlali |
| `400` / `422` | `VALIDATION_ERROR` | Eksik alan, `< 8` karakter gerekçe, hatalı telefon/posta kodu, geçersiz kuruş aralığı |
| `422` | `BUSINESS_RULE_VIOLATION` | İzin verilmeyen sipariş durum geçişi (`ALLOWED_SUBORDER_TRANSITIONS`), ürünü olan kategoriyi silme, stok aşımı |
| `404` | `NOT_FOUND` | Bulunamayan sipariş, mağaza, ürün veya destek talebi |
| `409` | `CONCURRENCY_CONFLICT` | `xmin` / `rowVersion` uyuşmazlığı |
| `409` | `DUPLICATE_IDEMPOTENCY_KEY` | Aynı `Idempotency-Key` ile farklı payload gönderimi (aynı payload'da önbellek sonucu döner) |
| `500` | `INTERNAL_ERROR` | Beklenmeyen sunucu hatası (`correlationId` ile izlenir) |

```json
{
  "type": "https://api.arasta.org.tr/problems/business-rule-violation",
  "title": "Kategori silme işlemi engellendi",
  "status": 422,
  "detail": "Silme engellendi: kategoriye bağlı 4 aktif ürün bulunuyor.",
  "code": "BUSINESS_RULE_VIOLATION",
  "correlationId": "corr-9b41c2e0",
  "timestampUtc": "2026-12-26T22:15:00Z"
}
```

---

## 2. 17 Servis Grubunun Endpoint Sözleşmesi

| # | Controller / Grup | Endpoint'ler | İstek / Yanıt DTO Özeti | Yetki / Politika |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Auth** | `POST /auth/login` · `POST /auth/refresh` · `POST /auth/logout` · `POST /auth/email-verify/request` · `POST /auth/email-verify/confirm` · `GET /auth/me` | `{ email, password }` -> `{ accessToken, expiresAtUtc, user, role }` (Refresh token `HttpOnly` cookie; **SMS OTP endpoint'i yok**) | `AllowAnonymous` (login/refresh) / `Authenticated` |
| **2** | **Customers (Hesabım)** | `GET/PUT /account/profile` · `PUT /account/preferences` · `POST /account/closure-request` · `GET/POST/PUT/DELETE /account/addresses` · `GET/POST/DELETE /account/favorites` · `GET/POST/DELETE /account/follows` · `GET/PUT /account/learning-progress` | `CustomerProfile`, `CustomerAccountPreferences`, `CustomerAddress`, `CustomerLearningProgress` | `Customer` (`sub == customerId`) |
| **3** | **Vendors (Public + Panel)** | `GET /stores` · `GET /stores/{slugOrId}` · `GET/PUT /vendor/settings` · `GET/POST/DELETE /vendor/announcements` · `GET/POST/PUT /vendor/tasks` · `POST /vendor/reviews/{id}/reply` · `GET /vendor/payouts` | `ArtisanStore`, `VendorSettings`, `StoreAnnouncement`, `ProductionTask`, `VendorReviewItem`, `VendorPayoutRecord` | Public (GET) / `Vendor` (`store_id` claim) |
| **4** | **Admin Vendor Governance** | `GET /admin/vendors` (`PagedQuery`) · `POST /admin/vendors/{storeId}/approve` · `POST /admin/vendors/{storeId}/reject` · `POST /admin/vendors/{storeId}/suspend` · `POST /admin/vendors/{storeId}/reactivate` | `{ reason?: string, note?: string }` (`reject`/`suspend` >=8 karakter) -> `AdminMutationResult` | `Arasta.Permission.ureticiler.*` |
| **5** | **Products & Moderation** | `GET /products` · `GET /products/{id}` · `POST/PUT/DELETE /vendor/products` · `GET /admin/products` (`PagedQuery`) · `POST /admin/products/{id}/approve` · `POST /admin/products/{id}/reject` | `Product`, `AdminProductModerationRow`, `{ reason }` -> `AdminMutationResult` | Public / `Vendor` / `Arasta.Permission.urunler.*` |
| **6** | **Categories** | `GET /categories` · `POST/PUT /admin/categories` · `POST /admin/categories/{id}/reorder` · `DELETE /admin/categories/{id}` | `CategoryItem`, `AdminCategoryConfig`, `{ direction: 'up'|'down' }` | Public / `Arasta.Permission.carsi-koleksiyonlar.*` |
| **7** | **Collections** | `GET /collections` · `POST/PUT /admin/collections` · `DELETE /admin/collections/{id}` | `Collection`, `AdminCollectionRecord` | Public / `Arasta.Permission.carsi-koleksiyonlar.*` |
| **8** | **Cart & Checkout** | `GET /cart` · `POST /cart/items` · `PATCH /cart/items/{id}` · `DELETE /cart/items/{id}` · `POST /cart/coupon` · `POST /checkout` (`Idempotency-Key` zorunlu) | `CartPricingSummary`, Checkout: `{ shippingAddressId, invoiceInfo, paymentMethod, installmentCount, couponCode, orderNote }` -> `MasterOrder` | `Customer` |
| **9** | **Orders & Sub-Orders** | `GET /orders` · `GET /orders/{orderNumber}` · `GET /vendor/sub-orders` · `PATCH /vendor/sub-orders/{id}/status` · `PATCH /vendor/sub-orders/{id}/shipping` · `GET /admin/orders` (`PagedQuery`) · `PATCH /admin/orders/{orderId}/sub-orders/{subOrderId}/status` | `MasterOrder`, `SubOrder`, `{ nextStatus, note, expectedRowVersion }` | `Customer` / `Vendor` / `Arasta.Permission.siparisler.*` |
| **10** | **Returns, Cancellations & Quotes** | `POST /orders/{orderId}/sub-orders/{subId}/cancel-request` · `POST /orders/{orderId}/sub-orders/{subId}/return-request` · `POST /attachments/upload` · `GET/POST /bulk-quotes` · `PATCH /vendor/bulk-quotes/{id}` · `POST /bulk-quotes/{id}/convert-order` | `AfterSalesRequest` (`itemSelections`, `attachmentIds`), `BulkQuoteRequest` -> `MasterOrder` | `Customer` / `Vendor` / `Admin` |
| **11** | **Payments & Webhooks** | `POST /payments/authorize` (`Idempotency-Key`) · `POST /payments/webhook/{provider}` (`iyzico` / `paytr` / `stripe` HMAC imza doğrulamalı) | `PaymentAuthorizationRequest` -> `PaymentAuthorizationResult` (`PaymentGatewaySlot`) | `Customer` / İmza Doğrulamalı Webhook |
| **12** | **Finance, Ledger & Payouts** | `GET /admin/finance/config` · `PUT /admin/finance/commission` · `GET /admin/finance/ledger` (`PagedQuery`) · `GET /admin/finance/transactions` (`PagedQuery`) · `GET /admin/finance/balances` · `GET /admin/finance/payout-periods` · `POST /admin/finance/payout-periods/{id}/approve` · `GET/POST /admin/finance/reconciliation` | `AdminCommissionConfig`, `AdminFinancialLedgerEntry`, `AdminAppendOnlyLedgerTransaction`, `AdminVendorBalanceSummary`, `AdminPayoutPeriod`, `AdminReconciliationRecord` | `Arasta.Permission.finans.*` (`financial_action`) |
| **13** | **Campaigns & Coupons** | `POST /cart/validate-coupon` · `GET /admin/campaigns` (`PagedQuery`) · `POST/PUT /admin/campaigns` · `DELETE /admin/campaigns/{id}` · `GET /admin/campaigns/usages` | `AdminCampaignCoupon`, `AdminCampaignUsageRecord`, `DiscountEvaluation` | `Customer` / `Arasta.Permission.kampanyalar.*` |
| **14** | **CMS Content & Workshops** | `GET /stories` · `GET /stories/{slug}` · `GET /learning` · `GET /learning/{slug}` · `GET /events` · `GET /admin/content` (`PagedQuery`) · `POST/PUT /admin/content` · `PATCH /admin/content/{id}/status` · `DELETE /admin/content/{id}` | `EditorialStory`, `CraftLearningItem`, `SocialEvent`, `AdminCmsContentItem` | Public / `Arasta.Permission.icerik.*` |
| **15** | **Customers Governance (Admin)** | `GET /admin/customers` (`PagedQuery`) · `PATCH /admin/customers/{id}/status` · `POST /admin/customers/{id}/notes` | `AdminCustomerRecord`, `{ status: 'active'|'suspended', reason }` | `Arasta.Permission.musteriler.*` |
| **16** | **Support, Messages & Notifications** | `GET/POST /messages/threads` · `POST /messages/threads/{id}/replies` · `GET /notifications` · `POST /notifications/read` · `GET /admin/support/tickets` (`PagedQuery`) · `PATCH /admin/support/tickets/{id}/status` · `POST /admin/support/tickets/{id}/messages` | `CustomerMessageThread`, `AccountNotificationItem`, `AdminSupportTicket` | `Customer` / `Vendor` / `Arasta.Permission.mesajlar-destek.*` |
| **17** | **RBAC, Audit Logs, Settings & Reports** | `GET /admin/rbac/roles` · `PUT /admin/rbac/users/{userId}/role` · `GET/PUT /admin/settings` · `GET /admin/audit-logs` (`PagedQuery`) · `GET /admin/audit-logs/export` · `POST /admin/reports/generate` · `POST /admin/reports/export-csv` | `AdminRoleDefinition`, `AdminPlatformSettings`, `AdminAuditLogEntry`, `AdminReportResult` | `yetki-yonetimi`, `sistem-ayarlari`, `denetim-kayitlari`, `raporlar` |
