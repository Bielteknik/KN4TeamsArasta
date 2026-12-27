using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Arasta.Application.Auth;
using Arasta.Application.Catalog;
using Arasta.Domain.Audit;
using Arasta.Domain.Catalog;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace Arasta.IntegrationTests;

public sealed class CatalogRealIntegrationTests : IClassFixture<RealPostgresApiFactory>
{
    private readonly RealPostgresApiFactory _factory;
    private readonly HttpClient _client;

    public CatalogRealIntegrationTests(RealPostgresApiFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task CategoryHierarchy_PreventsCircularParent_AndBlocksDeleteWithProducts()
    {
        var adminId = await SeedUserAsync($"cat.admin.{Guid.NewGuid():N}@arasta.org.tr", "ArastaTest123", UserType.Admin, AdminRoleIds.SuperAdmin);
        Guid? rootId = null;
        Guid? childId = null;

        try
        {
            var token = await LoginAndGetAccessTokenAsync(await GetUserEmailAsync(adminId), "ArastaTest123");

            // Create root category
            var rootReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/catalog/categories")
            {
                Content = JsonContent.Create(new CreateCategoryRequest(
                    null, "Test El İşleri", $"test-el-isleri-{Guid.NewGuid():N}"[..24],
                    "Alt başlık", "Açıklama", "", 1, true))
            };
            rootReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            var rootRes = await _client.SendAsync(rootReq);
            Assert.Equal(HttpStatusCode.Created, rootRes.StatusCode);
            var root = await rootRes.Content.ReadFromJsonAsync<CategoryDto>();
            Assert.NotNull(root);
            rootId = root!.Id;

            // Create child category
            var childReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/catalog/categories")
            {
                Content = JsonContent.Create(new CreateCategoryRequest(
                    rootId, "Test İğne Oyası", $"test-igne-oyasi-{Guid.NewGuid():N}"[..24],
                    "Alt başlık", "Açıklama", "", 1, true))
            };
            childReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            var childRes = await _client.SendAsync(childReq);
            Assert.Equal(HttpStatusCode.Created, childRes.StatusCode);
            var child = await childRes.Content.ReadFromJsonAsync<CategoryDto>();
            Assert.NotNull(child);
            childId = child!.Id;

            // Circular parent check: setting root's parent to child -> 422
            var cycleReq = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/catalog/categories/{rootId}")
            {
                Content = JsonContent.Create(new UpdateCategoryRequest(
                    childId, root.Name, root.Slug, root.Subtitle, root.Description, root.ImageUrl, 1, true, false))
            };
            cycleReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            var cycleRes = await _client.SendAsync(cycleReq);
            Assert.Equal(HttpStatusCode.UnprocessableEntity, cycleRes.StatusCode);

            // Tree endpoint returns hierarchy
            var treeRes = await _client.GetAsync("/api/v1/catalog/categories/tree");
            Assert.Equal(HttpStatusCode.OK, treeRes.StatusCode);
            var tree = await treeRes.Content.ReadFromJsonAsync<List<CategoryTreeNodeDto>>();
            Assert.NotNull(tree);
            var rootNode = tree!.FirstOrDefault(n => n.Id == rootId);
            Assert.NotNull(rootNode);
            Assert.Contains(rootNode!.Children, c => c.Id == childId);

            // Deleting root while it has child -> 422
            var delRootReq = new HttpRequestMessage(HttpMethod.Delete, $"/api/v1/catalog/categories/{rootId}");
            delRootReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            var delRootRes = await _client.SendAsync(delRootReq);
            Assert.Equal(HttpStatusCode.UnprocessableEntity, delRootRes.StatusCode);
        }
        finally
        {
            if (childId is { } cid) await CleanupCategoryAsync(cid);
            if (rootId is { } rid) await CleanupCategoryAsync(rid);
            await CleanupUserAsync(adminId);
        }
    }

    [Fact]
    public async Task Store_Product_Variant_Stock_Collection_And_Moderation_FullFlow_OnPostgres()
    {
        var vendor1UserId = await SeedUserAsync($"v1.{Guid.NewGuid():N}@arasta.org.tr", "ArastaTest123", UserType.Customer, null);
        var vendor2UserId = await SeedUserAsync($"v2.{Guid.NewGuid():N}@arasta.org.tr", "ArastaTest123", UserType.Customer, null);
        var moderatorUserId = await SeedUserAsync($"mod.{Guid.NewGuid():N}@arasta.org.tr", "ArastaTest123", UserType.Admin, AdminRoleIds.SuperAdmin);
        var contentEditorId = await SeedUserAsync($"ce.{Guid.NewGuid():N}@arasta.org.tr", "ArastaTest123", UserType.Admin, AdminRoleIds.ContentEditor);

        Guid? categoryId = null;
        Guid? storeId = null;
        Guid? productId = null;
        Guid? collectionId = null;

        try
        {
            var v1Token = await LoginAndGetAccessTokenAsync(await GetUserEmailAsync(vendor1UserId), "ArastaTest123");
            var v2Token = await LoginAndGetAccessTokenAsync(await GetUserEmailAsync(vendor2UserId), "ArastaTest123");
            var modToken = await LoginAndGetAccessTokenAsync(await GetUserEmailAsync(moderatorUserId), "ArastaTest123");
            var editorToken = await LoginAndGetAccessTokenAsync(await GetUserEmailAsync(contentEditorId), "ArastaTest123");

            // 1. Create Category
            var catReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/catalog/categories")
            {
                Content = JsonContent.Create(new CreateCategoryRequest(
                    null, "Seramik & Çini", $"seramik-{Guid.NewGuid():N}"[..20],
                    "El yapımı seramik", "Açıklama", "", 1, true))
            };
            catReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", modToken);
            var catRes = await _client.SendAsync(catReq);
            Assert.Equal(HttpStatusCode.Created, catRes.StatusCode);
            categoryId = (await catRes.Content.ReadFromJsonAsync<CategoryDto>())!.Id;

            // 2. Vendor 1 & Vendor 2 create profiles
            var v1ProfReq = new HttpRequestMessage(HttpMethod.Put, "/api/v1/vendors/me")
            {
                Content = JsonContent.Create(new UpsertVendorRequest("Usta 1", "Biyografi", "usta1@arasta.org.tr", null, "İznik", "123***89"))
            };
            v1ProfReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", v1Token);
            Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(v1ProfReq)).StatusCode);

            var v2ProfReq = new HttpRequestMessage(HttpMethod.Put, "/api/v1/vendors/me")
            {
                Content = JsonContent.Create(new UpsertVendorRequest("Usta 2", "Biyografi", "usta2@arasta.org.tr", null, "Bursa", null))
            };
            v2ProfReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", v2Token);
            Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(v2ProfReq)).StatusCode);

            // 3. Vendor 1 creates Store (PendingReview, IsPublished = false)
            var storeReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/stores")
            {
                Content = JsonContent.Create(new CreateStoreRequest(
                    categoryId.Value, "İznik Çini Atölyesi", $"iznik-cini-{Guid.NewGuid():N}"[..22],
                    "İÇ", "Ahmet Usta", "Çini Ustası", "İznik", 18, "El boyaması çini",
                    "Kısa açıklama", null, null, null, null, null, "iznik@arasta.org.tr", null, null, 5))
            };
            storeReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", v1Token);
            var storeRes = await _client.SendAsync(storeReq);
            Assert.Equal(HttpStatusCode.Created, storeRes.StatusCode);
            var store = await storeRes.Content.ReadFromJsonAsync<StoreDto>();
            storeId = store!.Id;
            Assert.False(store.IsPublished);

            // 4. Vendor 2 cannot edit Vendor 1's store -> 403
            var stealStoreReq = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/stores/{storeId}")
            {
                Content = JsonContent.Create(new UpdateStoreRequest(
                    categoryId.Value, "Çalınan Mağaza", "Ahmet", "Usta", "İznik", 18, "Çini",
                    "Kısa", null, null, null, null, null, "a@arasta.org.tr", null, null, "Open", 5))
            };
            stealStoreReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", v2Token);
            Assert.Equal(HttpStatusCode.Forbidden, (await _client.SendAsync(stealStoreReq)).StatusCode);

            // 5. ContentEditor cannot approve store -> 403
            var editorModStoreReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/moderation/stores/{storeId}")
            {
                Content = JsonContent.Create(new ModerationActionRequest("approve", "İçerik editörü onay denemesi"))
            };
            editorModStoreReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", editorToken);
            Assert.Equal(HttpStatusCode.Forbidden, (await _client.SendAsync(editorModStoreReq)).StatusCode);

            // 6. SuperAdmin approves store -> 200
            var approveStoreReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/moderation/stores/{storeId}")
            {
                Content = JsonContent.Create(new ModerationActionRequest("approve", "Belgeler eksiksiz ve doğrulandı."))
            };
            approveStoreReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", modToken);
            Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(approveStoreReq)).StatusCode);

            // 7. Vendor 1 creates Product (Price 125000 kurus = 1250 TL, InitialStock = 5)
            var prodReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/products")
            {
                Content = JsonContent.Create(new CreateProductRequest(
                    storeId.Value, categoryId.Value, "El Boyaması İznik Kase", null,
                    "Geleneksel motifli kase", "Detaylı açıklama", "Çini", "Kuvars seramik",
                    "20x8 cm", "5 gün", "ReadyToShip", "Fast", 3, "TrackInventory",
                    125000, null, 5, null, null))
            };
            prodReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", v1Token);
            var prodRes = await _client.SendAsync(prodReq);
            Assert.Equal(HttpStatusCode.Created, prodRes.StatusCode);
            var prod = await prodRes.Content.ReadFromJsonAsync<ProductDto>();
            productId = prod!.Id;

            // 8. Add Variant with unique SKU
            var varReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/products/{productId}/variants")
            {
                Content = JsonContent.Create(new CreateProductVariantRequest(
                    "Turkuaz 20cm", $"IZN-{Guid.NewGuid():N}"[..12].ToUpperInvariant(), 0, "{\"color\":\"Turkuaz\"}", 3, true))
            };
            varReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", v1Token);
            var varRes = await _client.SendAsync(varReq);
            Assert.Equal(HttpStatusCode.Created, varRes.StatusCode);
            var variant = await varRes.Content.ReadFromJsonAsync<ProductVariantDto>();

            // 9. Negative stock adjustment on variant -> 422
            var negStockReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/products/{productId}/stock")
            {
                Content = JsonContent.Create(new AdjustStockRequest(variant!.Id, -10, "Stok düşümü"))
            };
            negStockReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", v1Token);
            Assert.Equal(HttpStatusCode.UnprocessableEntity, (await _client.SendAsync(negStockReq)).StatusCode);

            // 10. Optimistic concurrency conflict with stale ExpectedRowVersion -> 409
            var staleStockReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/products/{productId}/stock")
            {
                Content = JsonContent.Create(new AdjustStockRequest(variant.Id, 2, "Stok ekleme", 999999))
            };
            staleStockReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", v1Token);
            Assert.Equal(HttpStatusCode.Conflict, (await _client.SendAsync(staleStockReq)).StatusCode);

            // 11. Submit product for moderation -> PendingReview
            var submitReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/products/{productId}/submit");
            submitReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", v1Token);
            Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(submitReq)).StatusCode);

            // 12. SuperAdmin approves product -> Published
            var approveProdReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/moderation/products/{productId}")
            {
                Content = JsonContent.Create(new ModerationActionRequest("approve", "Ürün görselleri ve açıklaması uygun."))
            };
            approveProdReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", modToken);
            Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(approveProdReq)).StatusCode);

            // Public products list now includes the product
            var pubProdRes = await _client.GetAsync($"/api/v1/products?storeId={storeId}");
            Assert.Equal(HttpStatusCode.OK, pubProdRes.StatusCode);
            var pubBody = await pubProdRes.Content.ReadAsStringAsync();
            Assert.Contains(productId.Value.ToString(), pubBody);

            // 13. Critical price update on published product triggers PendingReview + IsPublished = false
            var updateProdReq = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/products/{productId}")
            {
                Content = JsonContent.Create(new UpdateProductRequest(
                    categoryId.Value, "El Boyaması İznik Kase", "Geleneksel motifli kase",
                    "Detaylı açıklama", "Çini", "Kuvars seramik", "20x8 cm", "5 gün",
                    "ReadyToShip", "Fast", 3, "TrackInventory", 195000, null, null, null))
            };
            updateProdReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", v1Token);
            var updateProdRes = await _client.SendAsync(updateProdReq);
            Assert.Equal(HttpStatusCode.OK, updateProdRes.StatusCode);
            var updatedProd = await updateProdRes.Content.ReadFromJsonAsync<ProductDto>();
            Assert.Equal("PendingReview", updatedProd!.ModerationStatus);
            Assert.False(updatedProd.IsPublished);

            // 14. Create Collection and assign ordered products
            var colReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/catalog/collections")
            {
                Content = JsonContent.Create(new CreateCollectionRequest(
                    storeId, "Kış Çini Seçkisi", $"kis-cini-{Guid.NewGuid():N}"[..20],
                    "Özel seçki", "Küratör notu", "", "Kış 2026", true, true, 1, true, true))
            };
            colReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", modToken);
            var colRes = await _client.SendAsync(colReq);
            Assert.Equal(HttpStatusCode.Created, colRes.StatusCode);
            collectionId = (await colRes.Content.ReadFromJsonAsync<CollectionDto>())!.Id;

            var colItemsReq = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/catalog/collections/{collectionId}/products")
            {
                Content = JsonContent.Create(new[] { new CollectionProductOrderRequest(productId.Value, 1) })
            };
            colItemsReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", modToken);
            var colItemsRes = await _client.SendAsync(colItemsReq);
            Assert.Equal(HttpStatusCode.OK, colItemsRes.StatusCode);
            var colUpdated = await colItemsRes.Content.ReadFromJsonAsync<CollectionDto>();
            Assert.Single(colUpdated!.Products);

            // 15. Verify AuditLogs were persisted in PostgreSQL
            using var scope = _factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
            var modAuditCount = await db.AuditLogs.CountAsync(a =>
                (a.EntityId == productId.ToString() || a.EntityId == storeId.ToString()) &&
                a.Result == AuditResult.Success);
            Assert.True(modAuditCount >= 2);
        }
        finally
        {
            await using var conn = new NpgsqlConnection(RealPostgresApiFactory.GetConnectionString());
            await conn.OpenAsync();
            if (collectionId is { } colId)
            {
                await ExecuteCleanupAsync(conn, "DELETE FROM catalog_collections WHERE \"Id\" = @id;", colId);
            }
            if (productId is { } pid)
            {
                await ExecuteCleanupAsync(conn, "DELETE FROM catalog_product_moderations WHERE \"ProductId\" = @id;", pid);
                await ExecuteCleanupAsync(conn, "DELETE FROM catalog_products WHERE \"Id\" = @id;", pid);
            }
            if (storeId is { } sid)
            {
                await ExecuteCleanupAsync(conn, "DELETE FROM catalog_store_moderations WHERE \"StoreId\" = @id;", sid);
                await ExecuteCleanupAsync(conn, "DELETE FROM catalog_stores WHERE \"Id\" = @id;", sid);
            }
            await ExecuteCleanupAsync(conn, "DELETE FROM catalog_vendors WHERE \"UserId\" = @id;", vendor1UserId);
            await ExecuteCleanupAsync(conn, "DELETE FROM catalog_vendors WHERE \"UserId\" = @id;", vendor2UserId);
            if (categoryId is { } cid)
            {
                await ExecuteCleanupAsync(conn, "DELETE FROM catalog_categories WHERE \"Id\" = @id;", cid);
            }
            await CleanupUserAsync(vendor1UserId);
            await CleanupUserAsync(vendor2UserId);
            await CleanupUserAsync(moderatorUserId);
            await CleanupUserAsync(contentEditorId);
        }
    }

    private static async Task ExecuteCleanupAsync(NpgsqlConnection conn, string sql, Guid id)
    {
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("id", id);
        await cmd.ExecuteNonQueryAsync();
    }

    private async Task CleanupCategoryAsync(Guid categoryId)
    {
        await using var conn = new NpgsqlConnection(RealPostgresApiFactory.GetConnectionString());
        await conn.OpenAsync();
        await ExecuteCleanupAsync(conn, "DELETE FROM catalog_categories WHERE \"Id\" = @id;", categoryId);
    }

    private async Task<Guid> SeedUserAsync(string email, string password, UserType userType, string? adminRoleId)
    {
        using var scope = _factory.Services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            FullName = "Katalog Test Kullanıcısı",
            UserType = userType,
            AdminRoleId = adminRoleId,
            AccountStatus = AccountStatus.Active,
            IsActive = true,
            EmailConfirmed = true,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        var res = await userManager.CreateAsync(user, password);
        Assert.True(res.Succeeded, string.Join(", ", res.Errors.Select(e => e.Description)));
        return user.Id;
    }

    private async Task<string> GetUserEmailAsync(Guid userId)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
        var user = await db.Users.IgnoreQueryFilters().FirstAsync(u => u.Id == userId);
        return user.Email!;
    }

    private async Task CleanupUserAsync(Guid userId)
    {
        await using var conn = new NpgsqlConnection(RealPostgresApiFactory.GetConnectionString());
        await conn.OpenAsync();
        await ExecuteCleanupAsync(conn, "DELETE FROM identity_users WHERE \"Id\" = @id;", userId);
    }

    private async Task<string> LoginAndGetAccessTokenAsync(string email, string password)
    {
        var res = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var payload = await res.Content.ReadFromJsonAsync<AuthTokenResponse>();
        return payload!.AccessToken;
    }
}
