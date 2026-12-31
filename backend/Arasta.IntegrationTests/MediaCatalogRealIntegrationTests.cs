using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Arasta.Application.Auth;
using Arasta.Application.Catalog;
using Arasta.Application.Media;
using Arasta.Domain.Catalog;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Arasta.IntegrationTests;

public sealed class MediaCatalogRealIntegrationTests : IClassFixture<RealPostgresApiFactory>
{
    private readonly RealPostgresApiFactory _factory;

    // Minimal valid 1x1 PNG (67 bytes)
    private static readonly byte[] ValidPngBytes = Convert.FromBase64String(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=");

    public MediaCatalogRealIntegrationTests(RealPostgresApiFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Product_And_Collection_Media_Sync_Tracks_Usage_And_Protects_InUse_Media()
    {
        var runTag = Guid.NewGuid().ToString("N")[..8];
        var adminEmail = $"med.adm.{runTag}@arasta-test.org.tr";
        var custEmail = $"med.cst.{runTag}@arasta-test.org.tr";
        var vendEmail = $"med.vnd.{runTag}@arasta-test.org.tr";

        var adminId = await SeedUserAsync(adminEmail, "ArastaTest123", UserType.Admin, AdminRoleIds.PlatformOwner);
        var custId = await SeedUserAsync(custEmail, "ArastaTest123", UserType.Customer);
        var vendUserId = await SeedUserAsync(vendEmail, "ArastaTest123", UserType.Vendor);

        Guid? catId = null;
        Guid? vendorId = null;
        Guid? storeId = null;
        Guid? prod1Id = null;
        Guid? prod2Id = null;
        Guid? colId = null;
        Guid? assetId = null;

        using var localStorageFactory = _factory.WithWebHostBuilder(builder =>
        {
            builder.UseSetting("Storage:Provider", "LocalDev");
            builder.UseSetting("Storage:LocalRootPath", Path.Combine(Path.GetTempPath(), $"arasta-media-test-{runTag}"));
        });

        try
        {
            using (var scope = localStorageFactory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
                var cat = new Category { Id = Guid.NewGuid(), Slug = $"med-cat-{runTag}", Name = $"Medya Kat {runTag}", IsActive = true };
                catId = cat.Id;
                db.Categories.Add(cat);

                var vendor = new Vendor { Id = Guid.NewGuid(), UserId = vendUserId, DisplayName = $"Medya Usta {runTag}", ContactEmail = vendEmail, IsVerified = true };
                vendorId = vendor.Id;
                db.Vendors.Add(vendor);

                var store = new Store
                {
                    Id = Guid.NewGuid(),
                    VendorId = vendor.Id,
                    PrimaryCategoryId = cat.Id,
                    Slug = $"med-store-{runTag}",
                    Monogram = "MD",
                    StoreName = $"Medya Atölye {runTag}",
                    ArtisanName = "Usta Ali",
                    City = "Ankara",
                    ContactEmail = vendEmail,
                    OperatingStatus = StoreOperatingStatus.Open,
                    ModerationStatus = ModerationStatus.Published,
                    IsPublished = true
                };
                storeId = store.Id;
                db.Stores.Add(store);

                var p1 = new Product
                {
                    Id = Guid.NewGuid(),
                    StoreId = store.Id,
                    VendorId = vendor.Id,
                    CategoryId = cat.Id,
                    Title = $"Medya Ürün 1 {runTag}",
                    Slug = $"med-p1-{runTag}",
                    PriceKurus = 15000,
                    Currency = "TRY",
                    ModerationStatus = ModerationStatus.Draft
                };
                var p2 = new Product
                {
                    Id = Guid.NewGuid(),
                    StoreId = store.Id,
                    VendorId = vendor.Id,
                    CategoryId = cat.Id,
                    Title = $"Medya Ürün 2 {runTag}",
                    Slug = $"med-p2-{runTag}",
                    PriceKurus = 25000,
                    Currency = "TRY",
                    ModerationStatus = ModerationStatus.Draft
                };
                prod1Id = p1.Id;
                prod2Id = p2.Id;
                db.Products.AddRange(p1, p2);
                await db.SaveChangesAsync();
            }

            var adminToken = await LoginAsync(localStorageFactory, adminEmail, "ArastaTest123");
            var custToken = await LoginAsync(localStorageFactory, custEmail, "ArastaTest123");

            using var adminClient = localStorageFactory.CreateClient();
            adminClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
            using var custClient = localStorageFactory.CreateClient();
            custClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", custToken);

            // 1. Direct upload valid PNG as admin
            using var form = new MultipartFormDataContent();
            var fileContent = new ByteArrayContent(ValidPngBytes);
            fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(fileContent, "file", $"test-{runTag}.png");
            form.Add(new StringContent($"Test Görsel {runTag}"), "title");
            form.Add(new StringContent("El emeği ürün görseli"), "altText");

            var uploadRes = await adminClient.PostAsync("/api/v1/admin/media/upload/direct", form);
            Assert.Equal(HttpStatusCode.OK, uploadRes.StatusCode);
            var uploaded = await uploadRes.Content.ReadFromJsonAsync<MediaAssetDetailDto>();
            Assert.NotNull(uploaded);
            assetId = uploaded!.Id;

            // Unauthorized customer cannot upload or sync product images
            using var badForm = new MultipartFormDataContent();
            var badBytes = new ByteArrayContent(ValidPngBytes);
            badBytes.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            badForm.Add(badBytes, "file", "unauth.png");
            var custUploadRes = await custClient.PostAsync("/api/v1/admin/media/upload/direct", badForm);
            Assert.Equal(HttpStatusCode.Forbidden, custUploadRes.StatusCode);

            var custSyncRes = await custClient.PutAsJsonAsync(
                $"/api/v1/products/{prod1Id}/images",
                new SyncProductImagesRequest([new ProductImageSyncItem(assetId, null, "Test", "Ana Görünüm", 0, true)]));
            Assert.Equal(HttpStatusCode.Forbidden, custSyncRes.StatusCode);

            // 2. Sync image onto prod1 and prod2 -> shared asset tracks 2 usages
            var sync1 = await adminClient.PutAsJsonAsync(
                $"/api/v1/products/{prod1Id}/images",
                new SyncProductImagesRequest([new ProductImageSyncItem(assetId, null, "Kapak Alt", "Ana Görünüm", 0, true)]));
            Assert.Equal(HttpStatusCode.OK, sync1.StatusCode);
            var p1Dto = await sync1.Content.ReadFromJsonAsync<ProductDto>();
            Assert.Single(p1Dto!.Images);
            Assert.Equal(assetId, p1Dto.Images[0].MediaAssetId);

            var sync2 = await adminClient.PutAsJsonAsync(
                $"/api/v1/products/{prod2Id}/images",
                new SyncProductImagesRequest([new ProductImageSyncItem(assetId, null, "Ürün 2 Alt", "Ana Görünüm", 0, true)]));
            Assert.Equal(HttpStatusCode.OK, sync2.StatusCode);

            // 3. Create collection referencing same assetId
            var colRes = await adminClient.PostAsJsonAsync(
                "/api/v1/catalog/collections",
                new CreateCollectionRequest(
                    storeId,
                    $"Medya Koleksiyon {runTag}",
                    $"med-col-{runTag}",
                    "Alt",
                    "Not",
                    null,
                    "2026",
                    false,
                    false,
                    1,
                    true,
                    false,
                    assetId,
                    null,
                    assetId,
                    "Koleksiyon Alt"));
            Assert.Equal(HttpStatusCode.Created, colRes.StatusCode);
            var colDto = await colRes.Content.ReadFromJsonAsync<CollectionDto>();
            colId = colDto!.Id;
            Assert.Equal(assetId, colDto.CoverMediaAssetId);

            // 4. Archive / Delete must be blocked while in use (422)
            var archiveBlocked = await adminClient.PostAsync($"/api/v1/admin/media/{assetId}/archive", null);
            Assert.Equal(HttpStatusCode.UnprocessableEntity, archiveBlocked.StatusCode);
            var deleteBlocked = await adminClient.DeleteAsync($"/api/v1/admin/media/{assetId}");
            Assert.Equal(HttpStatusCode.UnprocessableEntity, deleteBlocked.StatusCode);

            // 5. Unlink from prod1, prod2, and collection -> then archive succeeds
            await adminClient.PutAsJsonAsync($"/api/v1/products/{prod1Id}/images", new SyncProductImagesRequest([]));
            await adminClient.PutAsJsonAsync($"/api/v1/products/{prod2Id}/images", new SyncProductImagesRequest([]));
            await adminClient.PutAsJsonAsync(
                $"/api/v1/catalog/collections/{colId}",
                new UpdateCollectionRequest($"Medya Koleksiyon {runTag}", "Alt", "Not", "", "2026", false, false, 1, true, false, null, "", null, ""));

            var archiveOk = await adminClient.PostAsync($"/api/v1/admin/media/{assetId}/archive", null);
            Assert.Equal(HttpStatusCode.OK, archiveOk.StatusCode);
        }
        finally
        {
            using var scope = localStorageFactory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
            if (assetId.HasValue)
            {
                await db.MediaUsages.Where(u => u.MediaAssetId == assetId.Value).ExecuteDeleteAsync();
                await db.MediaVariants.Where(v => v.MediaAssetId == assetId.Value).ExecuteDeleteAsync();
                await db.MediaUploadSessions.Where(s => s.MediaAssetId == assetId.Value).ExecuteDeleteAsync();
                await db.MediaAssets.Where(a => a.Id == assetId.Value).ExecuteDeleteAsync();
            }
            if (colId.HasValue) await db.Collections.Where(c => c.Id == colId.Value).ExecuteDeleteAsync();
            var pids = new[] { prod1Id, prod2Id }.Where(x => x.HasValue).Select(x => x!.Value).ToList();
            if (pids.Count > 0)
            {
                await db.ProductImages.Where(i => pids.Contains(i.ProductId)).ExecuteDeleteAsync();
                await db.Products.Where(p => pids.Contains(p.Id)).ExecuteDeleteAsync();
            }
            if (storeId.HasValue) await db.Stores.Where(s => s.Id == storeId.Value).ExecuteDeleteAsync();
            if (vendorId.HasValue) await db.Vendors.Where(v => v.Id == vendorId.Value).ExecuteDeleteAsync();
            if (catId.HasValue) await db.Categories.Where(c => c.Id == catId.Value).ExecuteDeleteAsync();
            await db.Users.Where(u => u.Id == adminId || u.Id == custId || u.Id == vendUserId).ExecuteDeleteAsync();
        }
    }

    private async Task<Guid> SeedUserAsync(string email, string password, UserType userType, string? adminRoleId = null)
    {
        using var scope = _factory.Services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FullName = "Media Test User",
            UserType = userType,
            AdminRoleId = adminRoleId,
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
