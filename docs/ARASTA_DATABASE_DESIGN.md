# ARASTA — PostgreSQL 17 ve Entity Framework Core 10 Veritabanı Tasarımı

**Hedef RDBMS:** PostgreSQL 17  
**ORM:** Entity Framework Core 10 (Npgsql.EntityFrameworkCore.PostgreSQL)  
**Para Birimi Standardı:** Tüm parasal tutarlar `bigint` tipinde **kuruş** (1 TL = 100 kuruş) olarak saklanır; ondalık `float`/`double` kullanılmaz.  
**Zaman Standardı:** Tüm tarih/saat sütunları `timestamptz` (UTC) saklanır; Türkçe gösterim (`"21 Aralık 2026 · 14:22"`) API dışı sunum/lokalizasyon katmanında üretilir.  
**Eşzamanlılık (Optimistic Concurrency):** PostgreSQL `xmin` sistem sütunu (`UseXminAsConcurrencyToken()` / `row_version`) kritik mutasyonlarda kullanılır.

---

## 1. Mantıksal Şemalar (PostgreSQL Schemas)

| Şema | Kapsam |
| :--- | :--- |
| `identity` | Kullanıcılar, müşteriler, adresler, yönetici hesapları, roller, izinler, oturumlar, bildirim tercihleri |
| `catalog` | Mağazalar, üretici başvuruları/belgeleri, kategoriler, koleksiyonlar, ürünler, varyantlar, yorumlar |
| `commerce` | Sepetler, ana siparişler, üretici alt siparişleri, sipariş kalemleri, durum geçmişi, iptal/iade talepleri, toplu teklifler |
| `finance` | Ödeme işlemleri, komisyon konfigürasyonu, eklemeli finansal defter (`ledger_transactions`), hakediş dönemleri, mutabakat |
| `cms` | Editoryal hikâyeler, atölye rehberleri, kullanıcı öğrenme ilerlemesi, sosyal etkinlikler, ana sayfa vitrinleri |
| `support` | Müşteri–üretici mesaj dizileri, yönetici destek talepleri, iç notlar, mağaza soruları, bildirim okundu kayıtları |
| `audit` | Değiştirilemez (`append-only`) denetim kayıtları (`audit_logs`) ve idempotency anahtar deposu |

---

## 2. Çekirdek Tablo Tanımları, Anahtarlar, Kısıtlar ve İndeksler

### 2.1 `identity` Şeması

1. **`identity.users`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `email varchar(255) NOT NULL UNIQUE`
   - `password_hash text NOT NULL` (ASP.NET Core Identity / Argon2id)
   - `full_name varchar(160) NOT NULL`
   - `phone varchar(32) NULL` (iletişim/kargo; **SMS kapalı**)
   - `user_type varchar(24) NOT NULL CHECK (user_type IN ('customer','vendor','admin'))`
   - `email_verified boolean NOT NULL DEFAULT false`
   - `sms_enabled boolean NOT NULL DEFAULT false CHECK (sms_enabled = false)`
   - `account_status varchar(24) NOT NULL DEFAULT 'active' CHECK (account_status IN ('active','suspended','closed_requested'))`
   - `suspension_reason text NULL`
   - `created_at_utc timestamptz NOT NULL DEFAULT now()`
   - `updated_at_utc timestamptz NOT NULL DEFAULT now()`
   - `deleted_at_utc timestamptz NULL`

2. **`identity.customer_profiles`**
   - `user_id uuid PRIMARY KEY REFERENCES identity.users(id) ON DELETE RESTRICT`
   - `first_name varchar(80) NULL`, `last_name varchar(80) NULL`
   - `city varchar(80) NOT NULL`, `birth_date date NULL`, `avatar_url text NULL`
   - `pending_email varchar(255) NULL`
   - `email_verification_status varchar(32) NOT NULL DEFAULT 'verified'`
   - `craft_interests jsonb NOT NULL DEFAULT '[]'::jsonb`
   - `bio_note text NOT NULL DEFAULT ''`
   - `preferences jsonb NOT NULL` (`CustomerAccountPreferences` alanları)
   - `closure_request jsonb NULL`
   - `legacy_id varchar(64) NULL UNIQUE`

3. **`identity.customer_addresses`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `customer_id uuid NOT NULL REFERENCES identity.users(id) ON DELETE CASCADE`
   - `title varchar(80) NOT NULL`, `full_name varchar(160) NOT NULL`, `phone varchar(32) NOT NULL`
   - `city varchar(80) NOT NULL`, `district varchar(80) NOT NULL`, `address_line text NOT NULL`, `postal_code varchar(16) NOT NULL`
   - `address_type varchar(16) NOT NULL DEFAULT 'individual' CHECK (address_type IN ('individual','corporate'))`
   - `company_name varchar(200) NULL`, `tax_or_id_number varchar(32) NULL`, `tax_office varchar(120) NULL`
   - `is_default boolean NOT NULL DEFAULT false`, `is_default_billing boolean NOT NULL DEFAULT false`
   - `deleted_at_utc timestamptz NULL`
   - Kısmi benzersiz indeks: `CREATE UNIQUE INDEX ux_customer_default_addr ON identity.customer_addresses (customer_id) WHERE is_default = true AND deleted_at_utc IS NULL;`

4. **`identity.admin_roles` & `identity.admin_role_permissions` & `identity.admin_users` & `identity.refresh_sessions`**
   - `admin_roles`: `id varchar(40) PRIMARY KEY` (`platform_owner` ... `reporting_analyst`), `name`, `short_name`, `aspnet_policy_name varchar(100) NOT NULL UNIQUE`, `hierarchy_level int NOT NULL`
   - `admin_role_permissions`: `(role_id, module_id, action)` bileşik PK
   - `admin_users`: `user_id uuid PRIMARY KEY REFERENCES identity.users(id)`, `role_id varchar(40) NOT NULL REFERENCES identity.admin_roles(id)`, `department varchar(120) NOT NULL`, `is_active boolean NOT NULL DEFAULT true`, `last_login_at_utc timestamptz NULL`
   - `refresh_sessions`: `id uuid PRIMARY KEY`, `user_id uuid NOT NULL REFERENCES identity.users(id)`, `token_hash text NOT NULL UNIQUE`, `issued_at_utc timestamptz NOT NULL`, `expires_at_utc timestamptz NOT NULL`, `revoked_at_utc timestamptz NULL`

---

### 2.2 `catalog` Şeması

1. **`catalog.stores`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `legacy_id varchar(64) NULL UNIQUE`
   - `owner_user_id uuid NULL REFERENCES identity.users(id) ON DELETE RESTRICT`
   - `slug varchar(140) NOT NULL UNIQUE`, `monogram varchar(8) NOT NULL`
   - `store_name varchar(160) NOT NULL`, `artisan_name varchar(160) NOT NULL`, `title varchar(160) NOT NULL`
   - `city varchar(80) NOT NULL`, `years_of_craft int NOT NULL CHECK (years_of_craft >= 0)`
   - `primary_category_slug varchar(64) NOT NULL REFERENCES catalog.categories(slug) ON DELETE RESTRICT`
   - `specialty text NOT NULL`, `short_description text NOT NULL`, `story text NOT NULL`, `manifesto text NOT NULL`, `quote text NOT NULL`
   - `cover_image text NOT NULL`, `profile_image text NOT NULL`
   - `visual_identity jsonb NULL`, `workshop_metadata jsonb NULL` (materials, techniques, milestones, videos)
   - `follower_count int NOT NULL DEFAULT 0`, `completed_orders int NOT NULL DEFAULT 0`, `daily_production_capacity int NULL`
   - `governance_status varchar(20) NOT NULL DEFAULT 'pending' CHECK (governance_status IN ('pending','approved','rejected','suspended'))`
   - `is_demo_flagship boolean NOT NULL DEFAULT false`, `deleted_at_utc timestamptz NULL`

2. **`catalog.vendor_applications`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `store_id uuid NOT NULL UNIQUE REFERENCES catalog.stores(id) ON DELETE RESTRICT`
   - `application_number varchar(40) NOT NULL UNIQUE`, `tax_number_masked varchar(32) NOT NULL`, `contact_email varchar(255) NOT NULL`
   - `application_note text NOT NULL`, `documents jsonb NOT NULL` (`AdminVendorDocumentCheck[]`)
   - `applied_at_utc timestamptz NOT NULL`, `reviewed_at_utc timestamptz NULL`, `reviewed_by_user_id uuid NULL REFERENCES identity.users(id)`
   - `rejection_reason text NULL`, `suspension_reason text NULL`

3. **`catalog.vendor_settings`**
   - `store_id uuid PRIMARY KEY REFERENCES catalog.stores(id) ON DELETE RESTRICT`
   - `daily_production_capacity int NOT NULL`, `default_carrier varchar(120) NOT NULL`
   - `free_shipping_threshold_kurus bigint NOT NULL DEFAULT 350000`
   - `standard_shipping_fee_kurus bigint NOT NULL DEFAULT 14500`
   - `vacation_mode boolean NOT NULL DEFAULT false`, `vacation_message text NOT NULL DEFAULT ''`, `packaging_note text NOT NULL DEFAULT ''`
   - `notifications jsonb NOT NULL` (`notifyNewOrder`, `notifyCustomQuote`, `notifyCustomerMessage`, `notifyOverdueTask`)
   - `payout_account_holder varchar(160) NOT NULL`, `payout_bank_name varchar(120) NOT NULL`, `payout_iban_masked varchar(40) NOT NULL` (tam IBAN yalnızca şifreli kasa/ödeme alt-üye işyeri tokenında tutulur)

4. **`catalog.categories`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `legacy_id varchar(64) NULL UNIQUE`
   - `slug varchar(64) NOT NULL UNIQUE` (`CategorySlug`)
   - `name varchar(120) NOT NULL`, `subtitle text NOT NULL`, `sub_categories jsonb NOT NULL DEFAULT '[]'::jsonb`
   - `display_order int NOT NULL`, `is_active boolean NOT NULL DEFAULT true`, `image text NOT NULL`

5. **`catalog.collections` & `catalog.collection_products`**
   - `collections`: `id uuid PRIMARY KEY`, `legacy_id varchar(64) NULL UNIQUE`, `store_id uuid NULL REFERENCES catalog.stores(id) ON DELETE SET NULL`, `title`, `subtitle`, `curator_note`, `category_slug`, `image`, `season`, `editor_pick`, `is_featured`, `showcase_order`, `is_active`
   - `collection_products`: `(collection_id, product_id, sort_order)` bileşik PK

6. **`catalog.products` & `catalog.product_variants` & `catalog.product_reviews`**
   - `products`:
     - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `legacy_id varchar(64) NULL UNIQUE`
     - `store_id uuid NOT NULL REFERENCES catalog.stores(id) ON DELETE RESTRICT`
     - `category_slug varchar(64) NOT NULL REFERENCES catalog.categories(slug) ON DELETE RESTRICT`
     - `title varchar(200) NOT NULL`, `sub_craft varchar(120) NOT NULL`, `collection_name varchar(140) NOT NULL`
     - `production_type varchar(40) NOT NULL`, `delivery_speed varchar(16) NOT NULL`, `delivery_days int NOT NULL CHECK (delivery_days > 0)`
     - `unit_price_kurus bigint NOT NULL CHECK (unit_price_kurus > 0)`
     - `stock int NULL CHECK (stock IS NULL OR stock >= 0)`
     - `listing_status varchar(20) NOT NULL DEFAULT 'Taslak' CHECK (listing_status IN ('Yayında','Taslak','Tükendi'))`
     - `moderation_status varchar(20) NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('pending','approved','rejected'))`
     - `moderation_rejection_reason text NULL`, `reviewed_by_user_id uuid NULL`
     - `is_customizable boolean NOT NULL DEFAULT false`, `supports_bulk_order boolean NOT NULL DEFAULT false`
     - `metadata jsonb NOT NULL` (`gallery`, `craftTags`, `craftPrepTime`, `shippingTime`, `material`, `dimensions`, `careInfo`, `description`, `makerStory`, vb.)
     - `deleted_at_utc timestamptz NULL`
     - İndeks: `(store_id, listing_status, moderation_status)`, `(category_slug, listing_status)`
   - `product_variants`: `id uuid PRIMARY KEY`, `product_id uuid NOT NULL REFERENCES catalog.products(id) ON DELETE CASCADE`, `color varchar(64) NULL`, `size varchar(64) NULL`, `sku varchar(80) NULL UNIQUE`, `price_override_kurus bigint NULL`, `stock int NULL`, `is_active boolean NOT NULL DEFAULT true`
   - `product_reviews`: `id uuid PRIMARY KEY`, `product_id uuid NOT NULL REFERENCES catalog.products(id) ON DELETE CASCADE`, `store_id uuid NOT NULL REFERENCES catalog.stores(id) ON DELETE RESTRICT`, `customer_id uuid NULL`, `author_name`, `city`, `rating smallint CHECK (rating BETWEEN 1 AND 5)`, `comment`, `verified_purchase`, `vendor_reply`, `vendor_reply_at_utc`

7. **`catalog.customer_favorites` & `catalog.customer_store_follows`**
   - `customer_favorites`: `(customer_id, target_type, target_id)` PK (`target_type IN ('product','collection','story')`), `created_at_utc`
   - `customer_store_follows`: `(customer_id, store_id)` PK, `created_at_utc`

---

### 2.3 `commerce` Şeması

1. **`commerce.carts` & `commerce.cart_items`**
   - `carts`: `id uuid PRIMARY KEY`, `customer_id uuid NOT NULL UNIQUE REFERENCES identity.users(id)`, `applied_coupon_code varchar(40) NULL`, `updated_at_utc timestamptz NOT NULL`
   - `cart_items`: `id uuid PRIMARY KEY`, `cart_id uuid NOT NULL REFERENCES commerce.carts(id) ON DELETE CASCADE`, `product_id uuid NOT NULL REFERENCES catalog.products(id) ON DELETE RESTRICT`, `variant_id uuid NULL REFERENCES catalog.product_variants(id)`, `quantity int NOT NULL CHECK (quantity > 0)`, `custom_note text NULL`, `order_details jsonb NULL`

2. **`commerce.master_orders`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `legacy_id varchar(64) NULL UNIQUE`
   - `order_number varchar(32) NOT NULL UNIQUE` (`ARS-YYYY-NNNN`)
   - `customer_id uuid NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT`
   - `created_at_utc timestamptz NOT NULL DEFAULT now()`
   - `shipping_address_snapshot jsonb NOT NULL`, `invoice_info_snapshot jsonb NOT NULL`
   - `payment_method varchar(24) NOT NULL`, `applied_coupon_code varchar(40) NULL`, `discount_label varchar(160) NULL`
   - `platform_commission_rate_decimal numeric(6,4) NOT NULL CHECK (platform_commission_rate_decimal BETWEEN 0.01 AND 0.35)`
   - Kuruş alanları (`bigint NOT NULL CHECK >= 0`): `original_subtotal_kurus`, `original_shipping_total_kurus`, `original_discount_total_kurus`, `original_grand_total_kurus`, `original_platform_commission_kurus`, `original_vendor_net_payout_kurus`, `cancelled_total_kurus`, `refunded_total_kurus`, `adjusted_subtotal_kurus`, `adjusted_shipping_total_kurus`, `adjusted_discount_total_kurus`, `adjusted_platform_commission_kurus`, `adjusted_vendor_net_payout_kurus`, `adjusted_grand_total_kurus`
   - `idempotency_key varchar(128) NULL UNIQUE`
   - İndeks: `(customer_id, created_at_utc DESC)`

3. **`commerce.sub_orders`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `legacy_id varchar(64) NULL UNIQUE`
   - `sub_order_number varchar(40) NOT NULL UNIQUE` (`ARS-YYYY-NNNN-NN`)
   - `master_order_id uuid NOT NULL REFERENCES commerce.master_orders(id) ON DELETE RESTRICT`
   - `store_id uuid NOT NULL REFERENCES catalog.stores(id) ON DELETE RESTRICT`
   - `status varchar(40) NOT NULL`, `production_status varchar(40) NOT NULL`, `shipping_status varchar(40) NOT NULL`
   - `carrier_name varchar(160) NOT NULL`, `tracking_code varchar(80) NULL`, `estimated_delivery_date varchar(80) NOT NULL`
   - Kilitli oran ve kuruş sütunları (`bigint NOT NULL CHECK >= 0`): `subtotal_kurus`, `discount_share_kurus`, `net_product_revenue_kurus`, `shipping_fee_kurus`, `platform_commission_rate_decimal`, `platform_commission_kurus`, `vendor_net_payout_kurus`, `payable_total_kurus`, `cancelled_amount_kurus`, `refunded_amount_kurus`, `adjusted_subtotal_kurus`, `adjusted_discount_share_kurus`, `adjusted_shipping_fee_kurus`, `adjusted_platform_commission_kurus`, `adjusted_vendor_net_payout_kurus`, `adjusted_payable_total_kurus`
   - İndeks: `(store_id, status)`, `(master_order_id)`

4. **`commerce.order_items`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `legacy_id varchar(64) NULL UNIQUE`
   - `sub_order_id uuid NOT NULL REFERENCES commerce.sub_orders(id) ON DELETE RESTRICT`
   - `product_id uuid NOT NULL REFERENCES catalog.products(id) ON DELETE RESTRICT`
   - `product_title_snapshot varchar(200) NOT NULL`, `unit_price_kurus bigint NOT NULL`
   - `quantity int NOT NULL CHECK (quantity > 0)`
   - `cancelled_quantity int NOT NULL DEFAULT 0 CHECK (cancelled_quantity >= 0)`
   - `returned_quantity int NOT NULL DEFAULT 0 CHECK (returned_quantity >= 0)`
   - `CHECK (cancelled_quantity + returned_quantity <= quantity)`
   - `line_total_kurus bigint NOT NULL`, `discount_share_kurus bigint NOT NULL`, `net_revenue_kurus bigint NOT NULL`, `platform_commission_kurus bigint NOT NULL`, `vendor_net_payout_kurus bigint NOT NULL`
   - `item_status varchar(32) NOT NULL`, `selected_color varchar(64) NULL`, `selected_size varchar(64) NULL`, `custom_note text NULL`, `order_details jsonb NULL`

5. **`commerce.sub_order_status_events` & `commerce.after_sales_requests` & `commerce.bulk_quote_requests` & `commerce.production_tasks`**
   - `sub_order_status_events`: `id uuid PK`, `sub_order_id uuid FK`, `status`, `note`, `actor_role`, `actor_user_id`, `occurred_at_utc timestamptz`
   - `after_sales_requests`: `id uuid PK`, `request_number varchar(40) UNIQUE`, `sub_order_id uuid FK`, `type ('cancel'|'return')`, `scope`, `reason`, `explanation`, `status`, `affected_amount_kurus bigint`, `item_selections jsonb`, `attachment_urls jsonb`, `history jsonb`, `requested_at_utc timestamptz`
   - `bulk_quote_requests`: `id uuid PK`, `request_number varchar(40) UNIQUE`, `customer_id uuid FK`, `store_id uuid FK`, `product_id uuid FK`, `pack_qty int`, `estimated_unit_price_kurus bigint`, `estimated_total_kurus bigint`, `quoted_unit_price_kurus bigint NULL`, `quoted_total_kurus bigint NULL`, `status`, `converted_master_order_id uuid NULL REFERENCES commerce.master_orders(id)`, `created_at_utc timestamptz`
   - `production_tasks`: `id uuid PK`, `store_id uuid FK`, `sub_order_id uuid NULL FK`, `order_number`, `scheduled_date date`, `due_date date`, `craft_hours numeric(5,2)`, `capacity_units int`, `stage`, `is_delayed boolean`

---

### 2.4 `finance` Şeması

1. **`finance.payment_transactions`**
   - `id uuid PRIMARY KEY`, `master_order_id uuid NOT NULL REFERENCES commerce.master_orders(id) ON DELETE RESTRICT`
   - `adapter_id varchar(32) NOT NULL` (`iyzico|paytr|stripe|demo-adapter`), `environment varchar(16) NOT NULL`
   - `transaction_ref varchar(120) NOT NULL UNIQUE`, `idempotency_key varchar(128) NOT NULL UNIQUE`
   - `status varchar(24) NOT NULL`, `currency char(3) NOT NULL DEFAULT 'TRY'`, `authorized_amount_kurus bigint NOT NULL CHECK (authorized_amount_kurus > 0)`, `installment_count int NOT NULL DEFAULT 1`
   - `raw_gateway_meta jsonb NULL`, `created_at_utc timestamptz NOT NULL`

2. **`finance.commission_configs` & `finance.commission_category_overrides`**
   - `commission_configs`: `id uuid PK`, `default_rate_decimal numeric(6,4) NOT NULL CHECK (default_rate_decimal BETWEEN 0.0100 AND 0.3500)`, `effective_from_utc timestamptz NOT NULL`, `updated_by_user_id uuid NOT NULL`, `reason text NOT NULL`
   - `commission_category_overrides`: `(config_id, category_slug)` PK, `rate_decimal numeric(6,4) NOT NULL`

3. **`finance.ledger_transactions` (APPEND-ONLY — DEĞİŞTİRİLEMEZ)**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `sequence_number bigserial NOT NULL UNIQUE`
   - `idempotency_key varchar(160) NOT NULL UNIQUE`
   - `occurred_at_utc timestamptz NOT NULL DEFAULT now()`
   - `master_order_id uuid NOT NULL REFERENCES commerce.master_orders(id) ON DELETE RESTRICT`
   - `sub_order_id uuid NOT NULL REFERENCES commerce.sub_orders(id) ON DELETE RESTRICT`
   - `store_id uuid NOT NULL REFERENCES catalog.stores(id) ON DELETE RESTRICT`
   - `transaction_type varchar(40) NOT NULL` (`ORDER_CAPTURE`, `SHIPPING_FEE`, `COUPON_DISCOUNT`, `PLATFORM_COMMISSION`, `PARTIAL_CANCEL_REVERSAL`, `PARTIAL_RETURN_REFUND`, `COMMISSION_REFUND_CREDIT`, `PAYOUT_BATCH_DEBIT`)
   - `direction varchar(10) NOT NULL CHECK (direction IN ('credit','debit'))`
   - `amount_kurus bigint NOT NULL CHECK (amount_kurus > 0)`
   - `commission_rate_decimal numeric(6,4) NOT NULL`
   - `source_entity_type varchar(32) NOT NULL`, `source_entity_id uuid NOT NULL`
   - `reversal_of_transaction_id uuid NULL REFERENCES finance.ledger_transactions(id)`
   - `payout_period_id uuid NULL REFERENCES finance.payout_periods(id)`
   - `description text NOT NULL`
   - **Veritabanı Koruması:** Uygulama rolünden `UPDATE` ve `DELETE` yetkileri alınır + `BEFORE UPDATE OR DELETE` trigger ile exception fırlatılır.

4. **`finance.payout_periods` & `finance.reconciliation_records`**
   - `payout_periods`: `id uuid PK`, `period_code varchar(32) UNIQUE`, `label`, `period_start_utc timestamptz`, `period_end_utc timestamptz`, `vendor_count int`, `gross_total_kurus bigint`, `commission_total_kurus bigint`, `deduction_total_kurus bigint`, `net_payout_total_kurus bigint`, `status varchar(40)`, `approved_by_user_id uuid NULL`, `approved_at_utc timestamptz NULL`
   - `reconciliation_records`: `id uuid PK`, `sub_order_id uuid NOT NULL REFERENCES commerce.sub_orders(id)`, `expected_net_payout_kurus bigint`, `recorded_ledger_kurus bigint`, `variance_kurus bigint`, `status varchar(32)`, `reviewed_by_user_id uuid NULL`, `reviewed_at_utc timestamptz NULL`, `note text NULL`

5. **`finance.campaigns` & `finance.campaign_usages`**
   - `campaigns`: `id uuid PK`, `code varchar(40) NOT NULL UNIQUE`, `title`, `description`, `is_active boolean`, `start_date date`, `end_date date`, `discount_type`, `discount_value bigint`, `min_cart_kurus bigint`, `max_discount_kurus bigint NULL`, `usage_limit int`, `used_count int NOT NULL DEFAULT 0`, `per_user_limit int`, `scope_type`, `scope_ids jsonb`, `deleted_at_utc timestamptz NULL`
   - `campaign_usages`: `id uuid PK`, `campaign_id uuid FK`, `master_order_id uuid FK`, `customer_id uuid FK`, `discount_applied_kurus bigint`, `used_at_utc timestamptz`
   - Benzersizlik/Limit İndeksi: `(campaign_id, customer_id)` üzerinden `per_user_limit` denetimi.

---

### 2.5 `cms`, `support` ve `audit` Şemaları

- **`cms.content_items`:** `id uuid PK`, `slug varchar(160) UNIQUE`, `content_type`, `linked_source_id`, `title`, `short_description`, `body_content`, `cover_image`, `category`, `tags jsonb`, `related_store_id uuid NULL`, `related_product_ids jsonb`, `status`, `publish_at_utc timestamptz`, `author_name`, `updated_by_user_id uuid`, `deleted_at_utc timestamptz NULL`
- **`cms.learning_progress`:** `customer_id uuid PK`, `started_ids jsonb`, `completed_ids jsonb`, `saved_ids jsonb`, `completed_step_keys jsonb`, `last_visited_sections jsonb`, `interested_event_ids jsonb`
- **`support.message_threads` & `support.thread_messages`:** Müşteri `CustomerMessageThread` ve Üretici `VendorConversation` modellerini tek tabloda birleştirir (`customer_id`, `store_id`, `master_order_id`, `sub_order_id`, `unread_for_customer`, `unread_for_vendor`).
- **`support.support_tickets`, `support.ticket_messages`, `support.ticket_internal_notes`:** Müşteri & üretici uyuşmazlık ve destek talepleri.
- **`audit.audit_logs` (APPEND-ONLY):** `id uuid PK`, `occurred_at_utc timestamptz NOT NULL`, `correlation_id varchar(80) NOT NULL`, `actor_user_id uuid NOT NULL`, `actor_name`, `actor_role_id`, `module_id`, `action`, `target_type`, `target_id`, `target_label`, `summary`, `reason`, `before_snapshot jsonb`, `after_snapshot jsonb`, `result`, `severity`, `source`. İndeksler: `(occurred_at_utc DESC)`, `(module_id, occurred_at_utc DESC)`, `(actor_user_id, occurred_at_utc DESC)`, `(correlation_id)`.
- **`audit.idempotency_keys`:** `key varchar(160) PK`, `request_hash char(64)`, `response_status int`, `response_body jsonb`, `created_at_utc timestamptz`, `expires_at_utc timestamptz`.

---

## 3. Silme, Arşivleme ve EF Core Politikaları

- **Fiziksel Silme Yasak Tablolar:** `users`, `stores`, `products` (siparişe girmişse), `master_orders`, `sub_orders`, `order_items`, `payment_transactions`, `ledger_transactions`, `audit_logs`, `payout_periods`.
- **Global Query Filter (`EF Core`):** Soft-delete uygulanan `users`, `customer_addresses`, `stores`, `products`, `campaigns`, `cms.content_items` için `.HasQueryFilter(e => e.DeletedAtUtc == null)` uygulanır; yönetim raporları `IgnoreQueryFilters()` ile arşivleri inceleyebilir.
- **Kuruş & Sayısal Doğrulama:** PostgreSQL üzerinde tüm tutar kolonlarında `CHECK (amount_kurus >= 0)` ve `order_items` içinde `CHECK (cancelled_quantity + returned_quantity <= quantity)` tanımlanır.
