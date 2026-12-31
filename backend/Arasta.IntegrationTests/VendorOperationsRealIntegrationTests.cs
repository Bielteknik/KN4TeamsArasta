using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Arasta.Application.Auth;
using Arasta.Application.Catalog;
using Arasta.Application.Media;
using Arasta.Domain.Catalog;
using Arasta.Domain.Commerce;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Arasta.IntegrationTests;

public sealed class VendorOperationsRealIntegrationTests : IClassFixture<RealPostgresApiFactory>
{
    private readonly RealPostgresApiFactory _factory;

    private static readonly byte[] ValidPngBytes = Convert.FromBase64String(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=");

    public VendorOperationsRealIntegrationTests(RealPostgresApiFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Vendor_Operations_Store_Products_Media_Dashboard_And_Idor_Isolation_Work()
    {
        var runTag = Guid.NewGuid().ToString("N")[..8];
        var v1Email = $"vo.v1.{runTag}@arasta-test.org.tr";
        var v2Email = $"vo.v2.{runTag}@arasta-test.org.tr";
        var custEmail = $"vo.cst.{runTag}@arasta-test.org.tr";

        var v1UserId = await SeedUserAsync(v1Email, "ArastaTest123", UserType.Vendor);
        var v2UserId = await SeedUserAsync(v2Email, "ArastaTest123", UserType.Vendor);
        var custUserId = await SeedUserAsync(custEmail, "ArastaTest123", UserType.Customer);

        Guid? catId = null;
        Guid? v1Id = null;
        Guid? v2Id = null;
        Guid? s1Id = null;
        Guid? s2Id = null;
        Guid? p1Id = null;
        Guid? p2Id = null;
        Guid? masterOrderId = null;
        Guid? subOrderId = null;
        Guid? assetId = null;

        using var localFactory = _factory.WithWebHostBuilder(builder =>
        {
            builder.UseSetting("Storage:Provider", "LocalDev");
            builder.UseSetting("Storage:LocalRootPath", Path.Combine(Path.GetTempPath(), $"arasta-vo-test-{runTag}"));
        });

        try
        {
            using (var scope = localFactory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
                var cat = new Category { Id = Guid.NewGuid(), Slug = $"vo-cat-{runTag}", Name = $"VO Kat {runTag}", IsActive = true };
                catId = cat.Id;
                db.Categories.Add(cat);

                var v1 = new Vendor { Id = Guid.NewGuid(), UserId = v1UserId, DisplayName = $"VO Usta 1 {runTag}", ContactEmail = v1Email, City = "Bursa", IsVerified = true };
                var v2 = new Vendor { Id = Guid.NewGuid(), UserId = v2UserId, DisplayName = $"VO Usta 2 {runTag}", ContactEmail = v2Email, City = "İzmir", IsVerified = true };
                v1Id = v1.Id;
                v2Id = v2.Id;
                db.Vendors.AddRange(v1, v2);

                var s1 = new Store
                {
                    Id = Guid.NewGuid(), VendorId = v1.Id, PrimaryCategoryId = cat.Id, Slug = $"vo-s1-{runTag}", Monogram = "V1",
                    StoreName = $"VO Mağaza 1 {runTag}", ArtisanName = "Usta 1", City = "Bursa", ContactEmail = v1Email,
                    OperatingStatus = StoreOperatingStatus.Open, ModerationStatus = ModerationStatus.Published, IsPublished = true
                };
                var s2 = new Store
                {
                    Id = Guid.NewGuid(), VendorId = v2.Id, PrimaryCategoryId = cat.Id, Slug = $"vo-s2-{runTag}", Monogram = "V2",
                    StoreName = $"VO Mağaza 2 {runTag}", ArtisanName = "Usta 2", City = "İzmir", ContactEmail = v2Email,
                    OperatingStatus = StoreOperatingStatus.Open, ModerationStatus = ModerationStatus.Published, IsPublished = true
                };
                s1Id = s1.Id;
                s2Id = s2.Id;
                db.Stores.AddRange(s1, s2);

                var p2 = new Product
                {
                    Id = Guid.NewGuid(), StoreId = s2.Id, VendorId = v2.Id, CategoryId = cat.Id,
                    Title = $"VO V2 Ürün {runTag}", Slug = $"vo-p2-{runTag}", PriceKurus = 20000, Currency = "TRY",
                    ModerationStatus = ModerationStatus.Published, IsPublished = true
                };
                p2Id = p2.Id;
                db.Products.Add(p2);

                var mo = new MasterOrder
                {
                    Id = Guid.NewGuid(), OrderNumber = $"ARS-VO-{runTag}", CustomerUserId = custUserId,
                    PaymentStatus = MasterPaymentStatus.Paid, SubtotalKurus = 20000, GrandTotalKurus = 20000,
                    ShippingAddressJson = "{}"
                };
                var so = new SubOrder
                {
                    Id = Guid.NewGuid(), MasterOrderId = mo.Id, StoreId = s2.Id, VendorId = v2.Id,
                    Status = SubOrderStatus.Paid, SubtotalKurus = 20000, CommissionRateBps = 1000,
                    CommissionKurus = 2000, VendorNetKurus = 18000
                };
                masterOrderId = mo.Id;
                subOrderId = so.Id;
                db.MasterOrders.Add(mo);
                db.SubOrders.Add(so);
                await db.SaveChangesAsync();
            }

            var t1 = await LoginAsync(localFactory, v1Email, "ArastaTest123");
            var t2 = await LoginAsync(localFactory, v2Email, "ArastaTest123");
            using var c1 = localFactory.CreateClient();
            c1.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", t1);
            using var c2 = localFactory.CreateClient();
            c2.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", t2);

            // 1. Store me + update + IDOR check
            var meRes = await c1.GetAsync("/api/v1/stores/me");
            Assert.Equal(HttpStatusCode.OK, meRes.StatusCode);

            var idorStoreRes = await c1.PutAsJsonAsync($"/api/v1/stores/{s2Id}", new UpdateStoreRequest(
                catId!.Value, "Hack", "Hack", "Usta", "Ankara", 1, "Çini", "Kısa", null, null, null, null, null, v1Email, null, null, "Open", 5));
            Assert.Equal(HttpStatusCode.Forbidden, idorStoreRes.StatusCode);

            // 2. Vendor media upload + IDOR check
            using var form = new MultipartFormDataContent();
            var bytes = new ByteArrayContent(ValidPngBytes);
            bytes.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(bytes, "file", $"vo-{runTag}.png");
            var upRes = await c1.PostAsync("/api/v1/vendor/media/upload/direct", form);
            Assert.Equal(HttpStatusCode.OK, upRes.StatusCode);
            var asset = await upRes.Content.ReadFromJsonAsync<MediaAssetDetailDto>();
            assetId = asset!.Id;

            var idorMedia = await c2.GetAsync($"/api/v1/vendor/media/{assetId}");
            Assert.Equal(HttpStatusCode.Forbidden, idorMedia.StatusCode);

            // 3. Update own store with logo/cover asset + extended fields
            var upStoreRes = await c1.PutAsJsonAsync($"/api/v1/stores/{s1Id}", new UpdateStoreRequest(
                catId.Value, $"VO Mağaza 1 {runTag}", "Usta 1", "Usta", "Bursa", 5, "Çini", "Kısa", "Hikaye", null, null, null, null, v1Email, "@vo", "https://arasta.org.tr", "Open", 8,
                assetId, assetId, "[]", "02241234567", v1Email, "Bursa Çarşı", "2 gün kargo", "{}", "SEO Başlık", "SEO Açıklama"));
            Assert.Equal(HttpStatusCode.OK, upStoreRes.StatusCode);

            // 4. Create product, sync images, submit moderation
            var createProdRes = await c1.PostAsJsonAsync("/api/v1/products", new CreateProductRequest(
                s1Id!.Value, catId.Value, $"VO V1 Ürün {runTag}", null, "Özet", "Açıklama", "Çini", "Seramik", "10x10", "2 gün", "ReadyToShip", "Fast", 2, "TrackInventory", 35000, null, 10, null, null));
            Assert.Equal(HttpStatusCode.Created, createProdRes.StatusCode);
            var createdProd = await createProdRes.Content.ReadFromJsonAsync<ProductDto>();
            p1Id = createdProd!.Id;

            var syncImgRes = await c1.PutAsJsonAsync($"/api/v1/products/{p1Id}/images",
                new SyncProductImagesRequest([new ProductImageSyncItem(assetId, null, "Kapak", "Ana Görünüm", 0, true)]));
            Assert.Equal(HttpStatusCode.OK, syncImgRes.StatusCode);

            var subRes = await c1.PostAsync($"/api/v1/products/{p1Id}/submit", null);
            Assert.Equal(HttpStatusCode.OK, subRes.StatusCode);

            // 5. Cross-vendor product & order IDOR checks
            var idorOrder = await c1.GetAsync($"/api/v1/vendor/orders/{subOrderId}");
            Assert.True(idorOrder.StatusCode is HttpStatusCode.Forbidden or HttpStatusCode.NotFound);

            // 6. Dashboard & notifications
            var dashRes = await c1.GetAsync("/api/v1/vendor/dashboard");
            Assert.Equal(HttpStatusCode.OK, dashRes.StatusCode);
            var dashJson = await dashRes.Content.ReadAsStringAsync();
            Assert.Contains("\"bankTransferConfigured\":false", dashJson);
            Assert.Contains("\"smsEnabled\":false", dashJson);
        }
        finally
        {
            using var scope = localFactory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
            if (assetId.HasValue)
            {
                await db.MediaUsages.Where(u => u.MediaAssetId == assetId.Value).ExecuteDeleteAsync();
                await db.MediaVariants.Where(v => v.MediaAssetId == assetId.Value).ExecuteDeleteAsync();
                await db.MediaAssets.Where(a => a.Id == assetId.Value).ExecuteDeleteAsync();
            }
            if (subOrderId.HasValue) await db.SubOrders.Where(s => s.Id == subOrderId.Value).ExecuteDeleteAsync();
            if (masterOrderId.HasValue) await db.MasterOrders.Where(m => m.Id == masterOrderId.Value).ExecuteDeleteAsync();
            var pids = new[] { p1Id, p2Id }.Where(x => x.HasValue).Select(x => x!.Value).ToList();
            if (pids.Count > 0)
            {
                await db.ProductImages.Where(i => pids.Contains(i.ProductId)).ExecuteDeleteAsync();
                await db.ProductStocks.Where(s => pids.Contains(s.ProductId)).ExecuteDeleteAsync();
                await db.Products.Where(p => pids.Contains(p.Id)).ExecuteDeleteAsync();
            }
            var sids = new[] { s1Id, s2Id }.Where(x => x.HasValue).Select(x => x!.Value).ToList();
            if (sids.Count > 0) await db.Stores.Where(s => sids.Contains(s.Id)).ExecuteDeleteAsync();
            var vids = new[] { v1Id, v2Id }.Where(x => x.HasValue).Select(x => x!.Value).ToList();
            if (vids.Count > 0) await db.Vendors.Where(v => vids.Contains(v.Id)).ExecuteDeleteAsync();
            if (catId.HasValue) await db.Categories.Where(c => c.Id == catId.Value).ExecuteDeleteAsync();
            await db.Users.Where(u => u.Id == v1UserId || u.Id == v2UserId || u.Id == custUserId).ExecuteDeleteAsync();
        }
    }

    private async Task<Guid> SeedUserAsync(string email, string password, UserType userType)
    {
        using var scope = _factory.Services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FullName = "VO Test User",
            UserType = userType,
            IsActive = true
        };
        var result = await userManager.CreateAsync(user, password);
        Assert.True(result.Succeeded, string.Join(";", result.Errors.Select(e => e.Description)));
        return user.Id;
    }

    private static async Task<string> LoginAsync(WebApplicationFactory<Program> factory, string email, string password)
    {
        using var client = factory.CreateClient();
        var res = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        res.EnsureSuccessStatusCode();
        var auth = await res.Content.ReadFromJsonAsync<AuthTokenResponse>();
        return auth!.AccessToken;
    }
}
