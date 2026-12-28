# ARASTA — PostgreSQL Test Ortamı ve Ödeme Sağlayıcıları Güvenli Kurulum Kılavuzu

Bu kılavuz, üretim veritabanına dokunmadan izole bir PostgreSQL test veritabanı (`arasta_test`) hazırlamak, tüm EF Core migration zincirini doğrulamak, frontend gerçek backend modlarını açmak ve `iyzico` / `PayTR` sandbox kimlik bilgilerini güvenli biçimde tanımlamak için hazırlanmıştır.

> **Güvenlik Kuralı:** Gerçek parolalar, API anahtarları, webhook secret'ları ve bağlantı dizeleri **asla** `appsettings.json`, `.env.example` veya Git deposuna yazılmamalıdır.

---

## 1. Ayrı PostgreSQL Test Veritabanı Hazırlığı

Üretim veritabanından (`ejdercom_arastaDB`) tamamen ayrı bir `arasta_test` veritabanı kullanın:

```sql
CREATE DATABASE arasta_test;
```

PowerShell oturumunda ortam değişkenlerini tanımlayın:

```powershell
$env:ARASTA_TEST_CONNECTION_STRING = "Host=<HOST>;Port=5432;Database=arasta_test;Username=<TEST_USER>;Password=<TEST_PASSWORD>"
$env:ARASTA_DESIGNTIME_CONNECTION_STRING = $env:ARASTA_TEST_CONNECTION_STRING
```

---

## 2. Migration Zincirini Test Veritabanına Uygulama

```powershell
dotnet ef database update --project backend/Arasta.Infrastructure --startup-project backend/Arasta.Api
```

Beklenen sıralı migration'lar:
1. `20261227125851_InitialIdentityAndAudit`
2. `20261227130850_AddAuditAppendOnlyTrigger`
3. `20261227131829_AddCatalogAndModeration`
4. `20261228153234_AddCommerceAndPayments`

Doğrulama sorgusu (PostgreSQL üzerinde):
```sql
SELECT "MigrationId" FROM "__ef_migrations_history" ORDER BY "MigrationId";
```

---

## 3. Gerçek PostgreSQL Entegrasyon Testlerini Çalıştırma

```powershell
dotnet test backend/Arasta.IntegrationTests/Arasta.IntegrationTests.csproj --verbosity normal
```

Kapsanan test sınıfları:
- `PostgresRealIntegrationTests` (Identity, JWT, Refresh Rotation, CSRF, CORS, RBAC, `audit_logs` append-only)
- `CatalogRealIntegrationTests` (Kategori hiyerarşisi, mağaza/ürün/varyant/stok/`xmin`/moderasyon)
- `CommerceRealIntegrationTests` (Misafir sepeti birleştirme, çok satıcılı sepet, checkout `Idempotency-Key`, webhook imza/replay, kısmi iade, `finance_ledger_transactions`)

---

## 4. Ödeme Sağlayıcıları (`iyzico` & `PayTR`) Yapılandırması

Ortam değişkenleri (veya `dotnet user-secrets`) ile tanımlayın:

```powershell
# iyzico Sandbox
$env:Payments__Iyzico__ApiKey = "<IYZICO_SANDBOX_API_KEY>"
$env:Payments__Iyzico__SecretKey = "<IYZICO_SANDBOX_SECRET_KEY>"
$env:Payments__Iyzico__WebhookSecret = "<IYZICO_WEBHOOK_SECRET>"
$env:Payments__Iyzico__BaseUrl = "https://sandbox-api.iyzipay.com"

# PayTR Sandbox
$env:Payments__PayTr__MerchantId = "<PAYTR_MERCHANT_ID>"
$env:Payments__PayTr__MerchantKey = "<PAYTR_MERCHANT_KEY>"
$env:Payments__PayTr__MerchantSalt = "<PAYTR_MERCHANT_SALT>"
```

- **Callback URL şablonu:** `https://<API_DOMAIN>/api/v1/payments/callback/{provider}`
- **Webhook URL şablonu:** `https://<API_DOMAIN>/api/v1/webhooks/payments/{provider}`
- **Not:** `DemoPaymentProviderAdapter` yalnızca `Development`/`Testing` ortamlarında çalışır; `Production` ortamında engellenir.

---

## 5. Frontend Çift Gerçek Backend Modu (`Catalog + Commerce`)

`frontend/.env.local` dosyasında (Git'e eklenmez):

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
NEXT_PUBLIC_USE_BACKEND_CATALOG=true
NEXT_PUBLIC_USE_BACKEND_COMMERCE=true
```

Bu iki bayrak birlikte `true` olduğunda frontend tüm katalog ve sepet/checkout/sipariş/panel verilerini merkezi `frontend/src/services/apiClient.ts` üzerinden gerçek ASP.NET Core API'den alır; mock verilere sessiz fallback yapılmaz.
