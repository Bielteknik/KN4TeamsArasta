# ARASTA — PHASE 09.3 Teknik Hazırlık Raporu (Sepet, Checkout, Ödeme ve Sipariş)

**Durum:** Hazırlık Raporu (PHASE 09.2 kapanışı sonrası, PHASE 09.3 kodlamasına başlanmadan önce)  
**Kapsam:** Çok satıcılı sepet, kuruş bazlı fiyatlandırma, `Idempotency-Key` korumalı checkout, `MasterOrder`/`SubOrder` hiyerarşisi, ödeme adaptörü (`iyzico`/`PayTR`), webhook güvenliği, `AfterSalesRequest` durum makinesi, audit & finansal ledger bağlantısı.

---

## 1. Cart ve CartItem Veri Modeli
- **`commerce_carts`** (`Cart`):
  - `Id` (`uuid`, PK)
  - `CustomerUserId` (`uuid?`, misafir sepet için `null`, giriş yapmış kullanıcıda zorunlu; `GuestSessionTokenHash` ile anonim sepet birleştirme desteği)
  - `DiscountCode` (`varchar(40)?`)
  - `Currency` (`varchar(3)`, varsayılan `"TRY"`)
  - `UpdatedAtUtc`, `ExpiresAtUtc`
  - `RowVersion` (`xmin` optimistic concurrency)
- **`commerce_cart_items`** (`CartItem`):
  - `Id` (`uuid`, PK)
  - `CartId` (`uuid`, FK -> `commerce_carts`)
  - `ProductId` (`uuid`, FK -> `catalog_products`)
  - `VariantId` (`uuid?`, FK -> `catalog_product_variants`)
  - `StoreId` (`uuid`, FK -> `catalog_stores`, denormalize satıcı gruplama için)
  - `Quantity` (`int`, `ck_cart_item_qty_positive`: `> 0`)
  - `CustomNote` (`varchar(500)?`), `CustomOrderDetailsJson` (`text?`)
  - **Güvenlik Kuralı:** `CartItem` üzerinde fiyat veya stok tutulmaz; her sepet okumasında ve checkout anında güncel `Product.PriceKurus`, `ProductVariant.PriceDeltaKurus` ve `ProductStock` veritabanından doğrulanır.

## 2. Multi-Vendor Cart (Çok Satıcılı Sepet)
- Sepet satırları `StoreId` bazında gruplanır (`VendorCartGroup`).
- Her `StoreId` için:
  - Mağaza uygunluğu (`Store.IsEligibleForSale(vendor.IsSuspended)`) kontrol edilir.
  - Ücretsiz kargo eşiği ve mağaza bazlı kargo ücreti ayrı hesaplanır.
  - Sepet yanıtında hem kalem bazlı stok uyarısı hem de mağaza alt toplamı (`SubtotalKurus`, `ShippingKurus`, `DiscountKurus`) döner.

## 3. `CalculateCartPricing` Kuruş Bazlı Hesaplama
- Frontend'deki `utils/commerce.ts` mantığı `Arasta.Domain/Commerce/CartPricingCalculator.cs` içine taşınır; tüm hesaplamalar **tam sayı `long` kuruş** üzerinden yapılır (ondalıklı `decimal`/`double` yuvarlama hatası sıfırlanır).
- **Kargo Eşiği:** 3.500 TL (`350_000` kuruş) ve üzeri mağaza alt toplamlarında kargo `0` kuruş; altında mağaza/platform kargo tarifesi uygulanır.
- **Oransal Dağıtım (`AllocateProportionalKurus`):** Sepet geneli kupon indirimi (örn. `CARSI3`) `SubOrder` ve `OrderItem` satırlarına kuruş bazında oransal dağıtılır; kalan küsurat kuruşlar en yüksek paya sahip satırlara 1'er kuruş eklenerek `sum(allocated) == totalDiscountKurus` garantilenir.
- **Komisyon Kilitleme:** Checkout anında geçerli platform komisyon oranı (`CommissionRateBps`, örn. `1200` = %12) `SubOrder` üzerine kilitlenir; sonradan değişen komisyon oranları geçmiş siparişleri etkilemez.

## 4. `Idempotency-Key` ve Checkout Transaction Sınırları
- `POST /api/v1/checkout` isteği `Idempotency-Key` header'ı zorunlu kılar (`commerce_idempotency_records`: `Key`, `UserId`, `RequestHash`, `ResponseStatusCode`, `ResponseBodyJson`, `OrderId`, `CreatedAtUtc`).
- Aynı `UserId + Idempotency-Key`:
  - Aynı `RequestHash` ile gelirse mevcut yanıt/sipariş döner (çift sipariş oluşmaz).
  - Farklı `RequestHash` ile gelirse `409 DUPLICATE_IDEMPOTENCY_KEY` döner.
- **Transaction Sınırı (`Serializable` veya `ReadCommitted` + `xmin`/satır kilidi):**
  1. Müşteri hesap durumu (`account_status == 'active'`) ve teslimat adresi doğrulanır.
  2. İlgili `ProductStock` satırları güncellenir (`QuantityOnHand` / `ReservedQuantity`, negatif stok check constraint + `xmin` concurrency).
  3. `MasterOrder`, `SubOrder`, `OrderItem` ve `StockMovement` kayıtları tek DB transaction içinde `PendingPayment` durumunda oluşturulur.
  4. Ödeme adaptörü 3DS başlatma çağrısı DB transaction'ı dışına taşınır veya outbox/telafi durumu ile yönetilir (uzun ağ çağrısı DB kilidi tutmaz).

## 5. `MasterOrder` / `SubOrder` İlişkisi
- **`commerce_master_orders`** (`MasterOrder`): Müşterinin tek ödeme işlemini temsil eder (`OrderNumber`, `CustomerUserId`, `ShippingAddressJson`, `BillingAddressJson`, `SubtotalKurus`, `ShippingKurus`, `DiscountKurus`, `GrandTotalKurus`, `PaymentStatus`, `CreatedAtUtc`).
- **`commerce_sub_orders`** (`SubOrder`): Her satıcı mağaza (`StoreId`) için bir alt sipariş (`SubOrderNumber`, `MasterOrderId`, `StoreId`, `VendorId`, `Status`, `SubtotalKurus`, `ShippingKurus`, `DiscountKurus`, `CommissionRateBps`, `CommissionKurus`, `VendorNetKurus`, `TrackingCode`, `CarrierName`, `RowVersion` `xmin`).
- **`commerce_order_items`** (`OrderItem`): Sipariş anındaki ürün başlığı, SKU, varyant adı, birim fiyat (`UnitPriceKurus`), adet (`Quantity`) ve satır toplamı anlık görüntü olarak saklanır.
- Durum geçişleri mevcut `Arasta.Domain/Commerce/OrderStateMachine.cs` kurallarına (`ALLOWED_SUBORDER_TRANSITIONS`) sıkı bağlıdır.

## 6. Ödeme Sağlayıcı Adaptör Arayüzü
- `Arasta.Application/Payments/IPaymentProviderAdapter.cs`:
  - `Initiate3dsPaymentAsync(PaymentInitiationRequest)` -> `PaymentInitiationResult` (`ProviderName`, `ProviderPaymentId`, `RedirectUrl` veya `ThreeDsHtmlContent`)
  - `VerifyWebhookSignature(IHeaderDictionary headers, string rawBody)` -> `bool`
  - `ParseWebhookEvent(string rawBody)` -> `PaymentWebhookEvent` (`EventId`, `ProviderPaymentId`, `MasterOrderId`, `Status`, `PaidKurus`)
  - `RefundAsync(RefundRequest)` -> `RefundResult`
- `Development` profilinde `DemoPaymentAdapter` açık tutulabilir; `Production` ortamında yalnızca imzalı gerçek sağlayıcı adaptörü aktiftir.

## 7. `iyzico` / `PayTR` Sandbox ve 3DS Akışları
- **Başlatma:** `POST /api/v1/checkout` `MasterOrder` (`PendingPayment`) yaratır ve adaptör üzerinden 3DS oturumu başlatır.
- **Callback / Return:** Kullanıcı 3DS doğrulamasından döndüğünde (`POST /api/v1/payments/callback/{provider}`) işlem sonucu doğrulanır; kesin ödeme onayı yalnızca imzalı webhook veya sunucu-sunucu sorgusu (`RetrievePaymentResult`) ile kesinleşir.
- **Başarısız / Süresi Dolan Ödeme:** Stok rezervasyonu telafi hareketiyle (`StockMovement` pozitif iade) serbest bırakılır ve `MasterOrder.PaymentStatus = Failed` işaretlenir.

## 8. Webhook İmza Doğrulama ve Tekrar İşleme Koruması
- `POST /api/v1/webhooks/payments/{provider}` `[AllowAnonymous]` ancak **zorunlu HMAC/imza doğrulamalıdır** (imzasız veya hatalı imzalı istekler `401`/`403` ile reddedilir ve `audit_logs` içine yazılır).
- **`commerce_payment_webhook_events`** tablosu (`Provider`, `ExternalEventId` UNIQUE, `PayloadHash`, `ProcessedAtUtc`):
  - Aynı `ExternalEventId` tekrar gelirse `200 OK` dönülüp ikinci kez işlenmez (idempotent webhook tüketimi).
  - Gelen `PaidKurus` tutarı `MasterOrder.GrandTotalKurus` ile birebir eşleşmiyorsa ödeme reddedilir ve güvenlik uyarısı loglanır.

## 9. `AfterSalesRequest`, İptal ve İade Durum Makinesi
- **`commerce_after_sales_requests`** (`AfterSalesRequest`): `SubOrderId`, `OrderItemId?`, `Type` (`Cancel` | `Return`), `Reason`, `RequestedQuantity`, `RefundKurus`, `Status` (`Requested` | `Approved` | `Rejected` | `Refunded`).
- Kısmi iptal / kısmi iade hesaplamasında `AllocateProportionalKurus` ile daha önce iade edilmiş tutarlar düşülerek toplam iade tutarının `SubOrder` net ödenen tutarını aşması engellenir (`0` kuruş sapma).

## 10. Sipariş Audit ve Finansal Ledger Bağlantısı
- Her kritik sipariş/ödeme/iade geçişi `audit_logs` (append-only) içine `CorrelationId` ile yazılır.
- Ödeme kesinleştiğinde ve iade onaylandığında `finance_ledger_transactions` (append-only) tablosuna çift taraflı/tiplenmiş defter kayıtları (`OrderPayment`, `PlatformCommission`, `VendorPayable`, `Refund`, `CommissionReversal`) işlenir; silme/güncelleme trigger ile engellenir.

## 11. Gerekli Migration ve Test Senaryoları
- **Planlanan Migration (`AddCommerceAndPayments`):** `commerce_carts`, `commerce_cart_items`, `commerce_idempotency_records`, `commerce_master_orders`, `commerce_sub_orders`, `commerce_order_items`, `commerce_payment_transactions`, `commerce_payment_webhook_events`, `commerce_after_sales_requests`.
- **Planlanan Test Senaryoları:**
  1. `CalculateCartPricing` kuruş yuvarlama ve `AllocateProportionalKurus` toplam değişmezlik unit testleri.
  2. Aynı `Idempotency-Key` ile paralel/tekrarlı checkout -> tek sipariş ve `409` hash uyuşmazlığı.
  3. Yetersiz stokta checkout reddi ve eşzamanlı stok düşümünde `xmin` çakışma koruması.
  4. Ödeme webhook imza doğrulama, tutar uyuşmazlığı reddi ve `ExternalEventId` replay koruması.
  5. Kısmi iptal/iade sonrası `0` kuruş sapma ve `SubOrder` durum makinesi geçiş testleri.
