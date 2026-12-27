# ARASTA — Veri Göçü ve Çekirdek Veri (Seed) Aktarım Planı

Bu plan, mevcut istemci tarafındaki **tüm `localStorage` anahtarlarını** ve **`src/data/*.ts` seed dosyalarını** PostgreSQL 17 veritabanına güvenli, idempotent ve kayıpsız biçimde taşımak için hazırlanmıştır.

---

## 1. İstemci `localStorage` Anahtarları -> PostgreSQL Tablo Eşlemesi

Kod tabanında tarama sonucu doğrulanan **33 `localStorage` anahtarının tamamı**:

### 1.1 `src/App.tsx` (`STORAGE_KEYS` — 24 Anahtar)
| `localStorage` Anahtarı | Kaynak Tip | Hedef PostgreSQL Tablosu | Dönüşüm / Göç Kuralı |
| :--- | :--- | :--- | :--- |
| `arasta_v51_cart` | `CartItem[]` | `commerce.carts` + `commerce.cart_items` | Gömülü `product` atılır; `product_id` + `quantity` + `order_details` eşlenir; fiyat sunucudan yeniden hesaplanır |
| `arasta_v51_addresses` | `CustomerAddress[]` | `identity.customer_addresses` | Tekil `isDefault` / `isDefaultBilling` korunur |
| `arasta_v51_orders` | `MasterOrder[]` | `commerce.master_orders`, `sub_orders`, `order_items`, `after_sales_requests`, `finance.payment_transactions` | Tarih string -> UTC `timestamptz`; `legacy_id` saklanır; TL alanlar atılıp `*_kurus` korunur |
| `arasta_v51_quotes` | `BulkQuoteRequest[]` | `commerce.bulk_quote_requests` | `estimated*`/`quoted*` TL -> `*_kurus` dönüştürülür |
| `arasta_v7_favorite_products` | `string[]` | `catalog.customer_favorites` (`target_type='product'`) | `Set` ile mükerrer temizliği |
| `arasta_v7_followed_stores` | `string[]` | `catalog.customer_store_follows` | Mağaza ID -> UUID eşlemesi |
| `arasta_v7_favorite_collections` | `string[]` | `catalog.customer_favorites` (`target_type='collection'`) | Koleksiyon ID -> UUID eşlemesi |
| `arasta_v7_customer_profile` | `CustomerProfile` | `identity.users` + `identity.customer_profiles` | `email` tekilleştirilir; `sms_enabled = false` zorlanır |
| `arasta_v7_customer_prefs` | `CustomerAccountPreferences` | `identity.customer_profiles.preferences` | JSONB olarak doğrudan aktarılır |
| `arasta_v7_message_threads` | `CustomerMessageThread[]` | `support.message_threads` + `thread_messages` | `arasta_v6_vendor_conversations` ile birleştirilir |
| `arasta_v7_read_order_notifs` | `string[]` | `support.notification_reads` | Bildirim okundu kaydı |
| `arasta_v7_learning_progress` | `CustomerLearningProgress` | `cms.learning_progress` | `customer_id` altına JSONB/ilişkisel yazılır |
| `arasta_v8_admin_vendor_gov` | `AdminVendorGovernanceRecord[]` | `catalog.stores` + `catalog.vendor_applications` | `applicantProfile` mağaza tablosuna ayrıştırılır; `taxNumberMasked` korunur |
| `arasta_v8_admin_product_mod` | `AdminProductModerationRecord[]` | `catalog.products` (`moderation_status`, `rejection_reason`) | `demoProduct` yoksa atlanır; varsa `products`'a birleştirilir |
| `arasta_v8_admin_audit_logs` | `AdminAuditLogEntry[]` | `audit.audit_logs` | Yalnızca gerçek operasyon kayıtları `source='demo_client_session'` etiketiyle arşivlenir |
| `arasta_v82_admin_commission` | `AdminCommissionConfig` | `finance.commission_configs` + `commission_category_overrides` | Yüzde (`12`) -> ondalık (`0.1200`) çevrilir |
| `arasta_v82_admin_payout_periods` | `AdminPayoutPeriod[]` | `finance.payout_periods` | `dateRange` -> `period_start_utc` & `period_end_utc` ayrıştırılır |
| `arasta_v82_admin_customers` | `AdminCustomerRecord[]` | `identity.users` + `customer_profiles` + `customer_admin_notes` | `isLiveActiveCustomer: true` kaydı `arasta_v7_customer_profile` ile birleştirilir |
| `arasta_v82_admin_cms_content` | `AdminCmsContentItem[]` | `cms.content_items` | `linkedSourceId` ile editoryal hikâye/rehber eşlenir |
| `arasta_v82_admin_categories` | `AdminCategoryConfig[]` | `catalog.categories` | Statik `CATEGORIES` ile birleştirilip tek katalog kaynağı yapılır |
| `arasta_v82_admin_collections` | `AdminCollectionRecord[]` | `catalog.collections` + `collection_products` | `productIds` join tablosuna açılır |
| `arasta_v82_admin_campaigns` | `AdminCampaignCoupon[]` | `finance.campaigns` | `code` uppercase benzersiz indeksle aktarılır |
| `arasta_v82_admin_campaign_usages` | `AdminCampaignUsageRecord[]` | `finance.campaign_usages` | `orderNumber` üzerinden `master_order_id` FK bağlanır |
| `arasta_v82_admin_support_tickets` | `AdminSupportTicket[]` | `support.support_tickets` + `ticket_messages` + `ticket_internal_notes` | `linkedOrderNumber` / `linkedStoreId` FK bağlanır |

### 1.2 Özellik Modülü Anahtarları (9 Ek Anahtar)
| Anahtar | Dosya | Hedef Tablo / Karar |
| :--- | :--- | :--- |
| `arasta_v6_vendor_orders` | `VendorDashboardPage.tsx` | `commerce.master_orders` / `sub_orders` (`arasta_v51_orders` ile `orderNumber` üzerinden tekilleştirilir) |
| `arasta_v6_vendor_quotes` | `VendorDashboardPage.tsx` | `commerce.bulk_quote_requests` (`arasta_v51_quotes` ile `requestNumber` üzerinden tekilleştirilir) |
| `arasta_v6_vendor_tasks` | `VendorDashboardPage.tsx` | `commerce.production_tasks` |
| `arasta_v6_vendor_conversations` | `VendorDashboardPage.tsx` | `support.message_threads` + `thread_messages` |
| `arasta_v6_vendor_announcements` | `VendorDashboardPage.tsx` | `catalog.store_announcements` |
| `arasta_v6_vendor_settings` | `VendorDashboardPage.tsx` | `catalog.vendor_settings` (TL eşikleri -> kuruş) |
| `arasta_v6_vendor_reviews` | `VendorDashboardPage.tsx` | `catalog.product_reviews` |
| `arasta_v7_favorite_stories` | `StoryDetailPage.tsx` | `catalog.customer_favorites` (`target_type='story'`) |
| `arasta_v7_search_history` | `marketplaceSearch.ts` | Yalnızca tarayıcı/oturum tercihi olarak kalabilir veya opsiyonel `identity.search_history` |

*(Not: `OrdersPage.tsx` içindeki `arasta_v7_read_order_notifs` anahtarı `App.tsx`'teki `readNotifications` anahtarı ile aynıdır.)*

---

## 2. Seed Dosyaları (`src/data/*.ts`) ve Kimlik Eşleştirme

- **`mallData.ts`:** `CATEGORIES` (8 kategori), `ARTISAN_STORES`, `PRODUCTS`, `FEATURED_COLLECTIONS`, `GALLERY_WORKS`, `SOCIAL_EVENTS` -> Idempotent seed runner ile `catalog.*` ve `cms.*` tablolarına yazılır. Her kaydın eski string ID'si (`store-nallihan`, `prod-kadin-1`) deterministik UUID v5 üretimiyle ve `legacy_id` kolonuyla korunur.
- **`editorialData.ts`:** `EDITORIAL_STORIES`, `CRAFT_LEARNING_ITEMS`, `INITIAL_CUSTOMER_PROFILE` (`Selin Arslan`), `INITIAL_CUSTOMER_MESSAGE_THREADS` -> `cms.content_items` ve başlangıç demo müşterisi.
- **`demoOrders.ts` & `vendorDemoData.ts`:** Başlangıç örnek sipariş ve üretim görevleri; üretim ortamında yalnızca **Staging/Demo** ortamına seed edilir, canlı üretime (`Production`) temiz katalog + sıfır sipariş ile çıkılır.
- **`adminDemoData.ts` & `adminSecondaryDemoData.ts`:** Komisyon varsayılanı (`%12`), kategori bazlı oranlar, başlangıç kategorileri ve kampanya tanımları seed edilir.

### Kesin Güvenlik Kuralı — Demo Admin Hesapları
- **`DEMO_ADMIN_ACCOUNTS` (`adm-owner-01` .. `adm-rep-09`) ve istemci `adminSession` nesnesi ASLA otomatik olarak üretim admin kullanıcılarına dönüştürülmez.**
- Üretim ortamı kurulumunda CLI/Seed komutuyla en az bir gerçek `platform_owner` hesabı güçlü parola + e-posta doğrulamasıyla oluşturulur; diğer yöneticiler davet/e-posta doğrulama akışıyla eklenir.

---

## 3. Dönüşüm Kuralları ve 6 Aşamalı Geçiş Sırası

1. **Tarih Ayrıştırma:** Türkçe tarih stringleri (`"21 Aralık 2026 · 14:22"`, `"Mayıs 2026"`) `Europe/Istanbul` (UTC+3) kabul edilerek `timestamptz` UTC'ye dönüştürülür; ayrıştırılamayan (`"Az önce"`, `"Mevcut Katalog"`) kayıtlar göç zamanına (`migration_timestamp_utc`) düşürülür ve `metadata.legacy_date_label` içine not edilir.
2. **Kuruş Doğrulama:** TL'den kuruşa çevrilen tüm fiyatlar ile mevcut `*_kurus` alanları çapraz doğrulanır (`payableTotalKurus === subtotalKurus - discountShareKurus + shippingFeeKurus`).
3. **Çalıştırma Sırası (Foreign Key Bağımlılığına Göre):**
   - **Aşama 1:** `identity.admin_roles` + `admin_role_permissions` + `catalog.categories`
   - **Aşama 2:** `identity.users` (müşteriler + mağaza sahipleri) + `customer_profiles` + `customer_addresses`
   - **Aşama 3:** `catalog.stores` + `vendor_applications` + `vendor_settings` + `products` + `collections`
   - **Aşama 4:** `finance.commission_configs` + `campaigns` + `cms.content_items` + `events`
   - **Aşama 5:** `commerce.master_orders` + `sub_orders` + `order_items` + `after_sales_requests` + `bulk_quote_requests` + `production_tasks` + `finance.payment_transactions` + `finance.ledger_transactions` (backfill)
   - **Aşama 6:** `support.message_threads` + `support_tickets` + `catalog.customer_favorites` + `audit.audit_logs`
4. **Doğrulama & Geri Dönüş (Rollback):** Her aşama tek veritabanı transaction'ı veya idempotent upsert ile koşulur; satır sayısı + toplam kuruş mutabakatı (`SUM(master_orders.adjusted_grand_total_kurus) == SUM(sub_orders.adjusted_payable_total_kurus)`) tutmazsa aşama rollback edilir.
