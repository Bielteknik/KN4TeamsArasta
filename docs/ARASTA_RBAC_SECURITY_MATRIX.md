# ARASTA — RBAC Yetki Matrisi ve Güvenlik Mimarisi

**Kaynak Dosyalar:** `src/types/admin.ts`, `src/utils/adminRbac.ts`, `src/utils/adminOperations.ts`, `src/utils/adminSecondaryServices.ts`, `src/components/admin/AdminAccessGate.tsx`  
**Hedef Yetkilendirme Katmanı:** ASP.NET Core (.NET 10) JWT Bearer Authentication + Policy-Based Authorization (`[Authorize(Policy = "...")]`)

---

## 1. Platform Yöneticisi Rol Hiyerarşisi (9 Rol)

| Rol ID (`AdminRoleId`) | Türkçe Adı | `hierarchyLevel` | `aspnetPolicyName` |
| :--- | :--- | :---: | :--- |
| `platform_owner` | Platform Sahibi | `100` | `Arasta.Policy.PlatformOwner` |
| `super_admin` | Süper Yönetici | `90` | `Arasta.Policy.SuperAdmin` |
| `operations_manager` | Operasyon Yöneticisi | `75` | `Arasta.Policy.OperationsManager` |
| `finance_manager` | Finans Yöneticisi | `70` | `Arasta.Policy.FinanceManager` |
| `vendor_approver` | Üretici Onay Yetkilisi | `60` | `Arasta.Policy.VendorApprover` |
| `product_moderator` | Ürün Moderatörü | `55` | `Arasta.Policy.ProductModerator` |
| `customer_support` | Müşteri Destek Yetkilisi | `50` | `Arasta.Policy.CustomerSupport` |
| `content_editor` | İçerik Editörü | `50` | `Arasta.Policy.ContentEditor` |
| `reporting_analyst` | Raporlama Yetkilisi | `40` | `Arasta.Policy.ReportingAnalyst` |

### Eylem Kodu Kataloğu (`AdminPermissionAction`)
- `view` (`Görüntüleme`), `create` (`Oluşturma`), `edit` (`Düzenleme`), `approve` (`Onaylama`), `reject` (`Reddetme`), `delete` (`Silme`), `export` (`Dışa Aktarma`), `financial_action` (`Finansal İşlem`).
- ASP.NET Core İzin Anahtarı Formatı (`getAspNetPolicyForPermission`): `Arasta.Permission.<moduleId>.<action>` (Örn: `Arasta.Permission.finans.financial_action`).

---

## 2. Tam RBAC İzin Matrisi (9 Rol × 14 Modül)

Tablo `src/utils/adminRbac.ts` (`ADMIN_ROLES`) ile **bire bir** uyumludur. `TÜMÜ` = `[view, create, edit, approve, reject, delete, export, financial_action]`.

| Modül (`AdminModuleId`) | `platform_owner` | `super_admin` | `operations_manager` | `vendor_approver` | `product_moderator` | `finance_manager` | `customer_support` | `content_editor` | `reporting_analyst` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `genel-bakis` | TÜMÜ | TÜMÜ | `view, export` | `view` | `view` | `view, export` | `view` | `view` | `view, export` |
| `ureticiler` | TÜMÜ | TÜMÜ | `view, edit, approve, reject, export` | `view, edit, approve, reject, export` | `view` | `view` | `view` | — | `view, export` |
| `urunler` | TÜMÜ | TÜMÜ | `view, edit, approve, reject, export` | `view` | `view, edit, approve, reject` | — | `view` | `view` | `view, export` |
| `siparisler` | TÜMÜ | TÜMÜ | `view, edit, approve, reject, export` | — | — | `view, export, financial_action` | `view, edit` | — | `view, export` |
| `finans` | TÜMÜ | TÜMÜ | `view` | — | — | `view, edit, approve, export, financial_action` | — | — | `view, export` |
| `musteriler` | TÜMÜ | TÜMÜ | `view, edit` | — | — | — | `view, edit` | — | `view` |
| `icerik` | TÜMÜ | TÜMÜ | — | — | — | — | — | `view, create, edit, approve, delete` | — |
| `carsi-koleksiyonlar` | TÜMÜ | TÜMÜ | `view, create, edit` | — | `view` | — | — | `view, create, edit, approve` | — |
| `kampanyalar` | TÜMÜ | TÜMÜ | `view, create, edit` | — | — | `view, approve` | — | `view, create, edit` | — |
| `mesajlar-destek` | TÜMÜ | TÜMÜ | `view, create, edit` | `view, create` | — | — | `view, create, edit` | — | — |
| `yetki-yonetimi` | TÜMÜ | `view, create, edit, export` | — | — | — | — | — | — | — |
| `sistem-ayarlari` | TÜMÜ | `view, edit, export` | — | — | — | — | — | — | — |
| `denetim-kayitlari` | TÜMÜ | TÜMÜ | `view` | `view` | `view` | `view, export` | — | — | `view, export` |
| `raporlar` | TÜMÜ | TÜMÜ | `view, export` | — | — | `view, export` | — | — | `view, export` |

---

## 3. Kritik Güvenlik ve Yetki Sınırları

### 3.1 `platform_owner` vs `super_admin` Ayrımı
- `super_admin`, `yetki-yonetimi` modülünde `delete`, `approve`, `reject` ve `financial_action` izinlerine **sahip değildir**.
- `super_admin`, `sistem-ayarlari` modülünde kritik sistem politikası onayı (`approve`), silme (`delete`) veya `financial_action` uygulayamaz.
- **Rol Atama Hiyerarşisi (`canAssignAdminRole` / `assertCanAssignAdminRole`):**
  - Yalnızca `platform_owner` başka bir kullanıcıya `platform_owner` veya `super_admin` rolü atayabilir / değiştirebilir.
  - `super_admin` yalnızca `hierarchyLevel < 90` olan uzman rolleri (`operations_manager` .. `reporting_analyst`) atayabilir.
  - Diğer 7 rol hiçbir şekilde rol ataması yapamaz (`403 FORBIDDEN`).

### 3.2 Çalışma Alanı ve Kiracı (Tenant) İzolasyonu
- **Müşteri API'leri (`/api/v1/account/*`, `/api/v1/orders/*`):** JWT içindeki `sub` (`customer_id`) claim'i ile kayıt sahipliği sunucuda zorunlu doğrulanır. Müşteri başka müşterinin siparişini, adresini veya destek talebini okuyamaz.
- **Üretici API'leri (`/api/v1/vendor/*`):** JWT içindeki `store_id` claim'i zorunlu filtredir. Üretici yalnızca kendi `SubOrder`, `Product`, `ProductionTask`, `BulkQuoteRequest` ve `VendorConversation` kayıtlarını görür ve değiştirir.
- **Yönetim API'leri (`/api/v1/admin/*`):** Sadece `user_type = 'admin'` ve `is_active = true` token'lar kabul edilir. Müşteri veya üretici token'ı `/api/v1/admin/*` altında doğrudan `403 FORBIDDEN` alır.

### 3.3 İşlem Bazlı Güvenlik Kontrolleri
- **Zorunlu Gerekçe (`reason >= 8` karakter):** Üretici reddi/askıya alma, ürün reddi, müşteri askıya alma, komisyon değişikliği, hakediş dönemi onayı, içerik/kategori/koleksiyon/kampanya silme işlemlerinde hem UI hem servis katmanı minimum 8 karakter gerekçe zorunlu kılar.
- **CSV Dışa Aktarım Denetimi:** `buildAuditLogCsv` (`denetim-kayitlari:export`) ve `exportReportToCsv` (`raporlar:export`) yalnızca yetkili rollerce çağrılır ve denetim kaydı oluşturur (`exportReportToCsv` içinde).
- **SMS Yasağı:** Hiçbir auth/OTP/MFA akışı SMS kullanamaz; doğrulama ve şifre sıfırlama yalnızca e-posta + opsiyonel TOTP Authenticator ile yapılır.
- **Demo Verilerin Üretim Güvenliği:** `DEMO_ADMIN_ACCOUNTS` (`isDemoAccount: true`) ve `authMode: 'client_demo_session'` üretim veritabanına aktarılmaz; `AccountSettingsPanel` kuralı gereği parola düz metin olarak hiçbir yerde saklanmaz.
- **Oturum Ömrü:** Access Token JWT kısa ömürlü (15 dk), Refresh Token `HttpOnly; Secure; SameSite=Lax` cookie'de hash'lenmiş rotasyonla (7 gün; admin için 8 saat mutlak süre) yönetilir.
