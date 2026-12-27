# ARASTA — Denetim Kayıtları (Audit Log) Spesifikasyonu

**Kaynak Sözleşme:** `AdminAuditLogEntry`, `AdminAuditSeverity`, `AdminAuditResult`, `AdminAuditSnapshot` (`src/types/admin.ts`)  
**Servisler:** `src/utils/adminOperations.ts` (`createAuditEntry`, `buildAuditLogCsv`), `src/utils/adminSecondaryServices.ts` (`makeAudit`), `src/App.tsx`

---

## 1. Standart Denetim Kaydı Şeması

Phase 08.3 kapsamında güncellenen `AdminAuditLogEntry` yapısı:

| Alan | Tip (TS -> PostgreSQL) | Açıklama |
| :--- | :--- | :--- |
| `id` | `string` -> `uuid` | Benzersiz denetim kaydı kimliği |
| `timestamp` | `string` (yalnızca UI görünümü) | Türkçe biçimli tarih-saat; sunucudan gelmez, UI formatlar |
| `timestampUtc` | `string` (ISO-8601) -> `timestamptz` | **Zorunlu** sunucu UTC zaman damgası |
| `correlationId` | `string` -> `varchar(80)` | Tek HTTP isteği veya olay zincirini bağlayan izleme kimliği (`X-Correlation-Id`) |
| `actorId` | `string` -> `uuid` | İşlemi yapan kullanıcı kimliği |
| `actorName` | `string` -> `varchar(160)` | İşlem anındaki ad-soyad fotoğrafı |
| `actorRoleId` | `AdminRoleId` -> `varchar(40)` | İşlem anındaki rol kodu |
| `actorRoleName` | `string` -> `varchar(80)` | Rol adı fotoğrafı |
| `moduleId` | `AdminModuleId` -> `varchar(40)` | Hedef yönetim modülü (`ureticiler`, `finans`, `yetki-yonetimi`, vb.) |
| `action` | `AdminPermissionAction` -> `varchar(32)` | `view | create | edit | approve | reject | delete | export | financial_action` |
| `targetType` | `varchar(24)` | `vendor | product | order | finance | customer | content | bazaar | campaign | support | report | session | system | export` |
| `targetId` | `string` -> `varchar(80)` | Etkilenen kaydın kimliği veya numarası |
| `targetLabel` | `string` -> `varchar(200)` | Okunabilir hedef başlığı |
| `summary` | `string` -> `text` | İşlem özeti |
| `reason` | `string?` -> `text NULL` | Kritik/ret/askı/finansal işlemlerde zorunlu (>=8 karakter) gerekçe |
| `beforeSnapshot` | `jsonb NULL` | Mutasyon öncesi kilit alanların görüntüsü |
| `afterSnapshot` | `jsonb NULL` | Mutasyon sonrası kilit alanların görüntüsü |
| `result` | `'success' | 'rejected' | 'error'` | İşlemin sonucu (yetki reddi `rejected` dahil) |
| `severity` | `'info' | 'warning' | 'critical'` | Olay şiddeti |
| `source` | `'demo_client_session' | 'backend_api'` | İstemci demo oturumu veya gerçek sunucu API ayrımı |

---

## 2. Değişmezlik (Append-Only) ve Saklama Kuralları

1. **Veritabanı Seviyesinde Kilit:**
   - Uygulama veritabanı kullanıcısına `audit_logs` üzerinde yalnızca `INSERT` ve `SELECT` izni verilir; `UPDATE` ve `DELETE` hakları `REVOKE` edilir. (Paylaşımlı PostgreSQL sunucularında şema oluşturma yetkisi yoksa tablo `public.audit_logs` altında tutulur.)
   - Ek savunma olarak `BEFORE UPDATE OR DELETE ON audit_logs` (`trg_audit_logs_append_only`) trigger'ı exception fırlatır.
   - Uygulama katmanında `AuditSnapshotSanitizer` (`Arasta.Domain/Audit/AuditSnapshotSanitizer.cs`) `BeforeSnapshot` / `AfterSnapshot` alanlarındaki e-posta, telefon ve gizli anahtar/parola alanlarını maskeler.
2. **Bölümleme ve Arşivleme (Retention):**
   - `occurred_at_utc` alanına göre aylık range partitioning önerilir.
   - Finans, sipariş ve yetki değişimi kayıtları yasal/mali denetim gereği **en az 10 yıl** soğuk depolamaya aktarılır; aktif PostgreSQL'de son 24 ay tutulur.
3. **Korelasyon Yayılımı (`X-Correlation-Id`):**
   - ASP.NET Core middleware her gelen istekte `X-Correlation-Id` okur veya `Guid` üretir; HTTP yanıt başlığına, `Serilog` log bağlamına, `ApiProblemDetails.correlationId` alanına ve `audit_logs.correlation_id` sütununa yazar.

---

## 3. PII ve Gizli Veri Maskeleme Politikası (`beforeSnapshot` / `afterSnapshot`)

Denetim kayıtlarının `jsonb` snapshot alanlarına **asla** aşağıdaki veriler yazılmaz:
- Parola, parola özeti (`passwordHash`), JWT access/refresh token, TOTP gizli anahtarı.
- Ham kredi kartı numarası, CVV, ödeme sağlayıcı API gizli anahtarı.
- Tam IBAN veya tam T.C. Kimlik / Vergi No (yalnızca maskeli: `TR** **** **12` / `*******8421`).
- Destek talebi veya müşteri şikâyet metinlerinin tam gövdesi yerine yalnızca durum/atama/sayısal değişim özetleri yazılır.

---

## 4. Zorunlu Denetlenen İşlem Kataloğu

| Modül | İşlem | `action` | `severity` | `beforeSnapshot` / `afterSnapshot` |
| :--- | :--- | :--- | :--- | :--- |
| `yetki-yonetimi` | Yönetici giriş / rol geçişi / rol atama | `view` / `edit` | `info` / `critical` | `{ roleId }` -> `{ roleId }` |
| `ureticiler` | Başvuru onay / ret / askıya alma / reaktivasyon | `approve` / `reject` | `info` / `warning` / `critical` | `{ status, reviewedBy }` |
| `urunler` | Ürün onay / ret | `approve` / `reject` | `info` / `warning` | `{ moderationStatus, listingStatus }` |
| `siparisler` | Alt sipariş durum müdahalesi | `edit` | `info` / `warning` | `{ status, productionStatus, adjustedPayableTotalKurus }` |
| `finans` | Komisyon oranı / kategori istisnası değişimi | `financial_action` | `warning` | `{ defaultRatePercent, categoryOverrides }` |
| `finans` | Hakediş dönemi onayı | `financial_action` | `warning` | `{ periodCode, status, netPayoutTotalKurus }` |
| `musteriler` | Hesap askıya alma / aktifleştirme / yönetici notu | `edit` | `warning` / `info` | `{ accountStatus, suspensionReason }` |
| `icerik` | İçerik oluşturma / yayın durumu / silme | `create`/`edit`/`approve`/`delete` | `info`/`warning`/`critical` | `{ status, title }` |
| `carsi-koleksiyonlar` | Kategori/koleksiyon düzenleme, sıralama, silme | `create`/`edit`/`delete` | `info`/`critical` | `{ id, name/title, displayOrder }` |
| `kampanyalar` | Kupon oluşturma/güncelleme/silme | `create`/`edit`/`delete` | `info`/`critical` | `{ code, isActive, discountValue }` |
| `mesajlar-destek` | Talep durumu değişimi / yanıt / iç not | `edit`/`create` | `info`/`warning` | `{ status, isDispute }` |
| `raporlar` / `denetim-kayitlari` | CSV / rapor dışa aktarımı | `export` | `warning` | `{ reportType, rowCount }` |
| **Her Modül** | **Başarısız Yetki Girişimi (`403` / `401`)** | İlgili aksiyon | `warning` | `result: 'rejected'` (Sunucu middleware tarafından otomatik yazılır) |
