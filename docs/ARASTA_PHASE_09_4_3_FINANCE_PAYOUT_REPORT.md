# ARASTA — PHASE 09.4.3 Finans, Üretici Hakedişleri ve Mutabakat Altyapısı Raporu

**Tarih:** 29 Aralık 2026  
**Faz:** PHASE 09.4.3 — Finans, Üretici Hakedişleri ve Mutabakat Altyapısı  

---

## 1. Finansal Domain Modeli ve Hesaplama Kuralları

- **Dosyalar:**
  - `backend/Arasta.Domain/Finance/PayoutAndReconciliationEntities.cs`
  - `backend/Arasta.Domain/Finance/PayoutCalculator.cs`
- **Modeller:**
  - `PayoutPeriod`: `Id`, `PeriodCode` (unique), `StartDateUtc`, `EndDateUtc`, `Status` (`Open`, `Calculated`, `Closed`), `CreatedAtUtc`, `ClosedAtUtc`, `CreatedBy`.
  - `VendorPayout`: `Id`, `VendorId`, `PayoutPeriodId`, `GrossSalesKurus`, `CommissionKurus`, `RefundAmountKurus`, `AdjustmentAmountKurus`, `NetPayableKurus`, `Currency` (`TRY`), `Status` (`Draft`, `Calculated`, `PendingApproval`, `Approved`, `Processing`, `Paid`, `Failed`, `Cancelled`), `PaymentReference`, `OperatorNote`, `FailureReason`, `RowVersion` (`xmin`).
  - `VendorPayoutItem`: `Id`, `VendorPayoutId`, `SubOrderId`, `FinanceLedgerEntryId` (**unique index** ile mükerrer hakediş engeli), `AmountKurus`, `EntryType`.
  - `FinanceReconciliation`: `Id`, `ReconciliationCode` (unique), `PeriodId`, `Status` (`Pending`, `Matched`, `DiscrepancyFound`, `Resolved`), `ExpectedAmountKurus`, `ActualAmountKurus`, `DifferenceAmountKurus`, `FindingsJson`, `Notes`, `RowVersion` (`xmin`).
- **Hesaplama Kuralları (`PayoutCalculator`):**
  - Tüm hesaplamalar tam sayı `long` kuruş cinsinden yapılır (floating-point kullanılmaz).
  - Yalnızca teslim edilmiş (`Delivered`, `ReturnRequested`, `Returned`) alt siparişler dahil edilir; `Cancelled` ve `PendingPayment` siparişler hariç tutulur.
  - Komisyon sipariş anındaki snapshot `CommissionKurus` değerinden alınır; kısmi iade durumunda `Refund` ve `CommissionReversal` defter hareketleri düşülür.

---

## 2. Veritabanı ve Migration

- **Konfigürasyon:** `backend/Arasta.Infrastructure/Persistence/Configurations/Finance/FinancePayoutConfigurations.cs`
- **Migration:** `20261229195700_AddFinancePayoutsAndReconciliation`
- **Tablolar:** `finance_payout_periods`, `finance_vendor_payouts`, `finance_vendor_payout_items`, `finance_reconciliations`.
- **Koruma & Bütünlük:**
  - Mevcut `finance_ledger_transactions` tablosu ve `trg_finance_ledger_append_only` koruması değiştirilmedi.
  - `finance_vendor_payout_items` üzerinde `FinanceLedgerEntryId` **unique index** ile aynı finans hareketinin birden fazla hakedişe girmesi veritabanı seviyesinde engellendi.
  - `(VendorId, PayoutPeriodId)` unique indeksi ve `xmin` concurrency tokenları eklendi.
  - `ejdercom_arastaDB` üzerinde ileri yönde başarıyla uygulandı (`Done.`).

---

## 3. Operasyon ve Üretici API'leri

- **Sözleşmeler:** `backend/Arasta.Application/Finance/FinanceContracts.cs`
- **Admin Finans API (`AdminFinanceController` — `finans` modülü RBAC):**
  - `GET /api/v1/admin/finance/overview` (`finans.view`)
  - `GET/POST /api/v1/admin/finance/payout-periods` (`finans.view` / `finans.financial_action`)
  - `GET/POST /api/v1/admin/finance/payouts` (`finans.view` / `finans.financial_action`)
  - `GET /api/v1/admin/finance/payouts/{id}` (`finans.view`)
  - `POST /api/v1/admin/finance/payouts/{id}/calculate` (`finans.financial_action`, DB transaction içinde)
  - `POST /api/v1/admin/finance/payouts/{id}/submit` (`finans.edit`)
  - `POST /api/v1/admin/finance/payouts/{id}/approve` (`finans.approve` + `finans.financial_action`, idempotent, dönem mutabakatı zorunlu)
  - `POST /api/v1/admin/finance/payouts/{id}/mark-paid` (`finans.financial_action`, idempotent, zorunlu `PaymentReference`)
  - `GET/POST /api/v1/admin/finance/reconciliations` ve `GET .../reconciliations/{id}` (sipariş/ödeme/komisyon/hakediş/iade/mükerrer kontrolleri; fark tespitinde deftere müdahale etmeden `DiscrepancyFound` raporlar)
- **Üretici Finans API (`VendorFinanceController`):**
  - `GET /api/v1/vendor/finance/summary`
  - `GET /api/v1/vendor/finance/payouts`
  - `GET /api/v1/vendor/finance/payouts/{id}` (başka üretici kaydına erişimde `403 Forbidden`)

---

## 4. Bekleyen İşler (Açık Sınırlamalar)

- **Gerçek Banka Ödemesi / EFT Entegrasyonu ve Banka Ekstresi Mutabakatı:** Otomatik banka API'si veya banka ekstresi (MT940/API) entegrasyonu bu fazda uygulanmamıştır. `mark-paid` işlemi operatör tarafından doğrulanan `PaymentReference` (dekont/transfer referansı) girilerek tamamlanır ve gerçek banka transferi olarak sunulmaz.
- **Kapsamlı Frontend Entegrasyonu:** Yönetim merkezi finans ekranlarının gerçek API'ye bağlanması PHASE 09.4.4 kapsamına bırakılmıştır.

---

## 5. Build ve Test Sonuçları

- **`dotnet build backend/Arasta.slnx --no-restore -m:1`:** Başarılı (`0 Hata`)
- **`Arasta.UnitTests` (`FinancePayoutUnitTests` dahil):** **25/25 başarılı** (`0` başarısız, `0` atlanan)
- **`Arasta.IntegrationTests` (`FinancePayoutRealIntegrationTests` dahil, gerçek PostgreSQL):** **17/17 başarılı** (`0` başarısız, `0` atlanan)
