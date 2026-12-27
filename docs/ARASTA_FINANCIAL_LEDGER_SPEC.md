# ARASTA — Finansal Defter, Kuruş Matematiği ve Hakediş Spesifikasyonu

**Kaynak Kodlar:** `src/utils/commerce.ts`, `src/utils/adminSecondaryServices.ts`, `src/utils/adminOperations.ts`, `src/services/paymentAdapter.ts`, `src/types/mall.ts`, `src/types/admin.ts`

---

## 1. Kuruş-Hassas Matematik ve Tek Doğruluk Kaynağı (Single Source of Truth)

ARASTA ticari motorunda tüm parasal hesaplamalar **tam sayı kuruş (`integer kuruş`)** üzerinden yapılır (`toKurus(tl) = Math.round(tl * 100)`).

### 1.1 Hamilton (En Büyük Kalan) Orantısal Dağıtım (`allocateProportionalKurus`)
Kupon indirimleri, kalem bazlı kısmi iptal ve kısmi iade kesintileri birden fazla üretici veya kaleme bölünürken kuruş kaybını sıfırlamak için `allocateProportionalKurus(totalKurus, weights)` uygulanır:
1. Her pay için `floor((totalKurus * weight) / sum(weights))` hesaplanır.
2. Kalan `remainder = totalKurus - sum(floors)` hesaplanır.
3. Paylar kesirli artık değerine göre büyükten küçüğe sıralanır (eşitlikte yüksek ağırlık, sonra düşük indeks) ve ilk `remainder` kaleme `+1` kuruş dağıtılır.
4. **Garanti:** `sum(result) === totalKurus` (sıfır kuruş sapması).

---

## 2. Sepet, Kargo, Kupon ve Checkout Hesaplama Formülü (`calculateCartPricing`)

1. **Üretici Bazlı Gruplama:** `bulkPackQty >= 20` veya `Toplu sipariş` dışındaki standart kalemler `storeId` bazında gruplanır (`VendorShipmentGroup`).
2. **Üretici Kargo Kuralı:**
   - Ücretsiz kargo eşiği: **3.500,00 TL** (`350.000 kuruş`, `FREE_SHIPPING_THRESHOLD`).
   - Mağaza ara toplamı `>= 350.000` kuruş ise `shippingFeeKurus = 0`.
   - Değilse: sepette `prod-ahsap-2` veya `unitPrice >= 12.000 TL` olan ağır ürün varsa `HEAVY_FURNITURE_SHIPPING = 29.000` kuruş (`290,00 TL`), aksi halde `STANDARD_VENDOR_SHIPPING = 14.500` kuruş (`145,00 TL`).
3. **Kupon / Kampanya Değerlendirmesi (`evaluateDiscountCode`):**
   - Kupon boşsa ve sepette `>= 3` farklı üretici ile toplam `>= 3.000,00 TL` varsa otomatik `CARSI3` (`25.000` kuruş = `250,00 TL`) uygulanır.
   - Aksi halde aktif `RuntimeCampaignDiscountRule` (veya varsayılan `ARASTA10` %10, `ATOLYE250` 1.500 TL üzeri 250 TL) kontrol edilir; tarih (`startDate`–`endDate`), toplam kullanım (`usageLimit`), kullanıcı limiti (`perUserLimit`), kapsam (`all | category | store | product`), alt limit (`minCartKurus`) ve tavan (`maxDiscountKurus`) uygulanır.
4. **İndirimin Üretici ve Kalemlere Dağıtımı:**
   - Toplam indirim önce mağaza brüt tutarlarına göre `SubOrder`'lara, ardından her `SubOrder` içinde kalem brüt tutarlarına göre `OrderItem`'lara `allocateProportionalKurus` ile dağıtılır.
5. **Komisyon Kilitleme (Checkout Snapshot):**
   - Checkout anındaki aktif oran (`platformCommissionRate`, varsayılan `0.12`) `MasterOrder.financials.platformCommissionRate` ve her `SubOrder.financials.platformCommissionRate` alanına kilitlenir.
   - `netRevenueKurus = lineTotalKurus - discountShareKurus`
   - `platformCommissionKurus = Math.round(netRevenueKurus * platformCommissionRate)`
   - `vendorNetPayoutKurus = netRevenueKurus - platformCommissionKurus`
   - `SubOrder.payableTotalKurus = netProductRevenueKurus + shippingFeeKurus`
   - `MasterOrder.grandTotalKurus = Σ SubOrder.payableTotalKurus`

---

## 3. Kısmi İptal, Kısmi İade ve Kargo Geri Ödeme Kuralları

Her `OrderItem` için `getOrderItemQuantityBreakdown(item)` üçlü adet ayrımı üretir:
- `totalQty = item.quantity`
- `activeQty`, `cancelledQty`, `returnedQty` (`active + cancelled + returned === totalQty`).

`computeSubOrderFinancials(items, originalShippingFeeKurus, lockedCommissionRate)` şu kuralları uygular:
1. Her kalem için `[activeQty, cancelledQty, returnedQty]` ağırlıklarıyla `lineTotalKurus`, `discountShareKurus`, `platformCommissionKurus` ve `vendorNetPayoutKurus` orantısal paylaştırılır.
2. **Kısmi İptal/İadede Kargo Kuralı:**
   - Alt siparişte en az 1 aktif birim kaldıysa (`totalActiveUnits > 0`), o mağazanın kargo ücreti korunur (`adjustedShippingFeeKurus = originalShippingFeeKurus`). Kısmi iptal sonrası kalan aktif tutar 3.500 TL altına düşse dahi müşteriye **sonradan ek kargo borcu yansıtılmaz**.
   - Alt siparişte hiç aktif birim kalmadıysa (`totalActiveUnits === 0`), kargo bedeli %100 iade edilir (`adjustedShippingFeeKurus = 0`) ve tamamen iptal ise `cancelledAmountKurus`'a, iade ise `refundedAmountKurus`'a eklenir.
3. **Orantısal Komisyon İadesi:** İptal/iade edilen ürün geliri üzerinden platform komisyonu düşülür; `adjustedPlatformCommissionKurus` yalnızca aktif ürün geliri üzerinden kalır.

---

## 4. Eklemeli Finansal Defter (Append-Only Ledger) Spesifikasyonu

`buildAppendOnlyLedgerTransactionsFromOrders` (`src/utils/adminSecondaryServices.ts`) her başarılı/bekleyen `MasterOrder` -> `SubOrder` için deterministik ve idempotent finansal hareket dizisi üretir (`AdminAppendOnlyLedgerTransaction`):

| `transactionType` | `direction` | Tutar Kaynağı (Kuruş) | Idempotency Anahtarı Şablonu |
| :--- | :---: | :--- | :--- |
| `ORDER_CAPTURE` | `credit` | `sub.financials.subtotalKurus` | `ledtx:{orderId}:{subOrderId}:ORDER_CAPTURE` |
| `SHIPPING_FEE` | `credit` | `sub.financials.shippingFeeKurus` | `ledtx:{orderId}:{subOrderId}:SHIPPING_FEE` |
| `COUPON_DISCOUNT` | `debit` | `sub.financials.discountShareKurus` | `ledtx:{orderId}:{subOrderId}:COUPON_DISCOUNT` |
| `PLATFORM_COMMISSION` | `debit` | `sub.financials.platformCommissionKurus` | `ledtx:{orderId}:{subOrderId}:PLATFORM_COMMISSION` |
| `PARTIAL_CANCEL_REVERSAL` | `debit` | `sub.financials.cancelledAmountKurus` | `ledtx:{orderId}:{subOrderId}:PARTIAL_CANCEL_REVERSAL` |
| `PARTIAL_RETURN_REFUND` | `debit` | `sub.financials.refundedAmountKurus` | `ledtx:{orderId}:{subOrderId}:PARTIAL_RETURN_REFUND` |
| `COMMISSION_REFUND_CREDIT` | `credit` | `platformCommissionKurus - adjustedPlatformCommissionKurus` | `ledtx:{orderId}:{subOrderId}:COMMISSION_REFUND_CREDIT` |
| `PAYOUT_BATCH_DEBIT` | `debit` | Hakediş döneminde üreticiye ödenen net tutar | `ledtx:payout:{periodId}:{storeId}:DEBIT` |

### Ödeme Başarısızlığı (`paymentGateway.status === 'demo_failed'`) Kuralı
- Başarısız ödeme kayıtlarında hiçbir defter kaydı (`ORDER_CAPTURE`, hakediş, komisyon) oluşturulmaz; `buildFinanceLedgerFromOrders` bu alt siparişleri `0` kuruş net bakiye ve `adjustedPayableTotalKurus = 0` olarak izler.

### Hakediş Uygunluk (`isEligibleForPayout`) ve Mutabakat (`buildReconciliationRecords`)
- Hakediş serbest bırakma kriteri: `paymentCode === 'verified'`, `sub.status` değeri `'Teslim edildi' | 'Kargoya verildi' | 'Dağıtımda'` (hedef üretim ortamında yalnızca `'Teslim edildi'` + iade penceresi sonrası serbest bırakma önerilir), `vendorNetPayoutKurus > 0`.
- **Mutabakat Farkı Mantığı:** `buildFinanceLedgerFromOrders` güncel `AdminCommissionConfig.categoryOverrides` oranlarını simüle ederken `SubOrder` checkout anındaki kilitli oranı taşır. Bu nedenle kategori oranı değiştirildiğinde `buildReconciliationRecords` bilinçli olarak `'Fark Tespit Edildi'` (`varianceKurus != 0`) üretir. Gerçek PostgreSQL defterinde geçmiş siparişler **sipariş anındaki kilitli oranı** koruyacak, oran değişiklikleri yalnızca yeni siparişlere veya açık düzeltme fişlerine uygulanacaktır.
