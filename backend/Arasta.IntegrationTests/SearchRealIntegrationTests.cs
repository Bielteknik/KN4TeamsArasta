using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Arasta.Application.Auth;
using Arasta.Application.Search;
using Arasta.Domain.Catalog;
using Arasta.Domain.Cms;
using Arasta.Domain.Identity;
using Arasta.Domain.Search;
using Arasta.Infrastructure.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Arasta.IntegrationTests;

public sealed class SearchRealIntegrationTests : IClassFixture<RealPostgresApiFactory>
{
    private readonly RealPostgresApiFactory _factory;
    private readonly HttpClient _client;

    public SearchRealIntegrationTests(RealPostgresApiFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task PublicSearch_Returns_Published_Items_And_Hides_Draft_And_OutOfStock_Items()
    {
        var runTag = Guid.NewGuid().ToString("N")[..8];
        var vendorUserId = await SeedUserAsync($"srch.v.{runTag}@arasta-test.org.tr", "ArastaTest123", UserType.Vendor);
        var adminUserId = await SeedUserAsync($"srch.a.{runTag}@arasta-test.org.tr", "ArastaTest123", UserType.Admin);

        Guid? catId = null;
        Guid? vendorId = null;
        Guid? storeId = null;
        Guid? pubProdId = null;
        Guid? draftProdId = null;
        Guid? zeroStockProdId = null;
        Guid? pubStoryId = null;
        Guid? draftStoryId = null;

        try
        {
            using (var scope = _factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
                var cat = new Category { Id = Guid.NewGuid(), Slug = $"srch-cat-{runTag}", Name = $"Arama Kat {runTag}", IsActive = true };
                catId = cat.Id;
                db.Categories.Add(cat);

                var vendor = new Vendor { Id = Guid.NewGuid(), UserId = vendorUserId, DisplayName = $"Arama Usta {runTag}", ContactEmail = $"srch.v.{runTag}@arasta-test.org.tr", IsVerified = true };
                vendorId = vendor.Id;
                db.Vendors.Add(vendor);

                var store = new Store
                {
                    Id = Guid.NewGuid(),
                    VendorId = vendor.Id,
                    PrimaryCategoryId = cat.Id,
                    Slug = $"srch-store-{runTag}",
                    Monogram = "SR",
                    StoreName = $"İznik Çini {runTag}",
                    ArtisanName = "Usta Ayşe",
                    City = "Bursa",
                    ContactEmail = $"srch.v.{runTag}@arasta-test.org.tr",
                    OperatingStatus = StoreOperatingStatus.Open,
                    ModerationStatus = ModerationStatus.Published,
                    IsPublished = true
                };
                storeId = store.Id;
                db.Stores.Add(store);

                var pubProd = new Product
                {
                    Id = Guid.NewGuid(),
                    StoreId = store.Id,
                    VendorId = vendor.Id,
                    CategoryId = cat.Id,
                    Title = $"El Yapımı İznik Kase {runTag}",
                    Slug = $"srch-pub-{runTag}",
                    ShortDescription = "Yayınlanmış ürün",
                    Description = "Açıklama",
                    SubCraft = "Çini",
                    PriceKurus = 45000,
                    Currency = "TRY",
                    StockPolicy = StockPolicy.TrackInventory,
                    ModerationStatus = ModerationStatus.Published,
                    IsPublished = true
                };
                pubProdId = pubProd.Id;
                db.Products.Add(pubProd);
                db.ProductStocks.Add(ProductStock.Create(pubProd.Id, null, 5));

                var draftProd = new Product
                {
                    Id = Guid.NewGuid(),
                    StoreId = store.Id,
                    VendorId = vendor.Id,
                    CategoryId = cat.Id,
                    Title = $"Taslak İznik Kase {runTag}",
                    Slug = $"srch-draft-{runTag}",
                    ShortDescription = "Taslak ürün",
                    Description = "Açıklama",
                    SubCraft = "Çini",
                    PriceKurus = 30000,
                    Currency = "TRY",
                    StockPolicy = StockPolicy.TrackInventory,
                    ModerationStatus = ModerationStatus.Draft,
                    IsPublished = false
                };
                draftProdId = draftProd.Id;
                db.Products.Add(draftProd);
                db.ProductStocks.Add(ProductStock.Create(draftProd.Id, null, 5));

                var zeroProd = new Product
                {
                    Id = Guid.NewGuid(),
                    StoreId = store.Id,
                    VendorId = vendor.Id,
                    CategoryId = cat.Id,
                    Title = $"Tükenmiş İznik Kase {runTag}",
                    Slug = $"srch-zero-{runTag}",
                    ShortDescription = "Stoksuz ürün",
                    Description = "Açıklama",
                    SubCraft = "Çini",
                    PriceKurus = 25000,
                    Currency = "TRY",
                    StockPolicy = StockPolicy.TrackInventory,
                    ModerationStatus = ModerationStatus.Published,
                    IsPublished = true
                };
                zeroStockProdId = zeroProd.Id;
                db.Products.Add(zeroProd);
                db.ProductStocks.Add(ProductStock.Create(zeroProd.Id, null, 0));

                var pubStory = new ContentItem
                {
                    Id = Guid.NewGuid(),
                    ContentType = CmsContentType.Story,
                    Title = $"İznik Çini Hikayesi {runTag}",
                    Slug = $"srch-pub-story-{runTag}",
                    Summary = "Geleneksel çini sanatı",
                    Content = "{\"text\":\"Detay\"}",
                    Status = CmsContentStatus.Published,
                    Category = cat.Slug,
                    PublishedAtUtc = DateTimeOffset.UtcNow,
                    CreatedBy = adminUserId,
                    UpdatedBy = adminUserId
                };
                var pubRev = new ContentRevision
                {
                    Id = Guid.NewGuid(),
                    ContentItemId = pubStory.Id,
                    RevisionNumber = 1,
                    Title = $"İznik Çini Hikayesi {runTag}",
                    Summary = "Geleneksel çini sanatı",
                    Content = "{\"text\":\"Detay\"}",
                    StatusAtRevision = CmsContentStatus.Published,
                    CreatedBy = adminUserId,
                    CreatedByName = "Search Test Admin"
                };
                pubStory.PublishedRevisionId = pubRev.Id;
                pubStoryId = pubStory.Id;
                db.ContentItems.Add(pubStory);
                db.ContentRevisions.Add(pubRev);

                var draftStory = new ContentItem
                {
                    Id = Guid.NewGuid(),
                    ContentType = CmsContentType.Story,
                    Title = $"Taslak İznik Hikayesi {runTag}",
                    Slug = $"srch-draft-story-{runTag}",
                    Summary = "Gizli taslak",
                    Content = "{\"text\":\"Taslak\"}",
                    Status = CmsContentStatus.Draft,
                    Category = cat.Slug,
                    CreatedBy = adminUserId,
                    UpdatedBy = adminUserId
                };
                var draftRev = new ContentRevision
                {
                    Id = Guid.NewGuid(),
                    ContentItemId = draftStory.Id,
                    RevisionNumber = 1,
                    Title = $"Taslak İznik Hikayesi {runTag}",
                    Summary = "Gizli taslak",
                    Content = "{\"text\":\"Taslak\"}",
                    StatusAtRevision = CmsContentStatus.Draft,
                    CreatedBy = adminUserId,
                    CreatedByName = "Search Test Admin"
                };
                draftStoryId = draftStory.Id;
                db.ContentItems.Add(draftStory);
                db.ContentRevisions.Add(draftRev);

                await db.SaveChangesAsync();
            }

            // Query with Turkish normalization (lowercase ascii 'iznik')
            var res = await _client.GetAsync($"/api/v1/public/search?q=iznik%20{runTag}");
            Assert.Equal(HttpStatusCode.OK, res.StatusCode);
            var payload = await res.Content.ReadFromJsonAsync<UnifiedSearchResponseDto>();
            Assert.NotNull(payload);
            Assert.Contains(payload!.Items, i => i.ContentType == "product" && i.Id == pubProdId.ToString());
            Assert.Contains(payload.Items, i => i.ContentType == "store" && i.Id == storeId.ToString());
            Assert.Contains(payload.Items, i => i.ContentType == "story" && i.Id == pubStoryId.ToString());
            Assert.DoesNotContain(payload.Items, i => i.Id == draftProdId.ToString());
            Assert.DoesNotContain(payload.Items, i => i.Id == zeroStockProdId.ToString());
            Assert.DoesNotContain(payload.Items, i => i.Id == draftStoryId.ToString());

            // Price filter + contentType=product
            var filteredRes = await _client.GetAsync($"/api/v1/public/search?q={runTag}&contentType=product&minPriceKurus=40000&maxPriceKurus=50000");
            Assert.Equal(HttpStatusCode.OK, filteredRes.StatusCode);
            var filteredPayload = await filteredRes.Content.ReadFromJsonAsync<UnifiedSearchResponseDto>();
            Assert.Single(filteredPayload!.Items);

            // Suggestions
            var sugRes = await _client.GetAsync($"/api/v1/public/search/suggestions?q={runTag}");
            Assert.Equal(HttpStatusCode.OK, sugRes.StatusCode);
            var sugPayload = await sugRes.Content.ReadFromJsonAsync<SearchSuggestionsResponseDto>();
            Assert.NotNull(sugPayload);
            Assert.NotEmpty(sugPayload!.Suggestions);
        }
        finally
        {
            using var scope = _factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
            var stats = await db.SearchQueryStats.Where(s => s.NormalizedQuery.Contains(runTag)).ToListAsync();
            db.SearchQueryStats.RemoveRange(stats);
            if (pubStoryId.HasValue || draftStoryId.HasValue)
            {
                var ids = new[] { pubStoryId, draftStoryId }.Where(x => x.HasValue).Select(x => x!.Value).ToList();
                await db.ContentItems.Where(x => ids.Contains(x.Id)).ExecuteUpdateAsync(s => s.SetProperty(c => c.PublishedRevisionId, (Guid?)null));
                await db.ContentRevisions.Where(r => ids.Contains(r.ContentItemId)).ExecuteDeleteAsync();
                await db.ContentItems.Where(c => ids.Contains(c.Id)).ExecuteDeleteAsync();
            }
            var prodIds = new[] { pubProdId, draftProdId, zeroStockProdId }.Where(x => x.HasValue).Select(x => x!.Value).ToList();
            if (prodIds.Count > 0)
            {
                await db.ProductStocks.Where(s => prodIds.Contains(s.ProductId)).ExecuteDeleteAsync();
                await db.Products.Where(p => prodIds.Contains(p.Id)).ExecuteDeleteAsync();
            }
            if (storeId.HasValue) await db.Stores.Where(s => s.Id == storeId.Value).ExecuteDeleteAsync();
            if (vendorId.HasValue) await db.Vendors.Where(v => v.Id == vendorId.Value).ExecuteDeleteAsync();
            if (catId.HasValue) await db.Categories.Where(c => c.Id == catId.Value).ExecuteDeleteAsync();
            await db.SaveChangesAsync();
            await db.Users.Where(u => u.Id == vendorUserId || u.Id == adminUserId).ExecuteDeleteAsync();
        }
    }

    [Fact]
    public async Task AccountSearchHistory_Enforces_User_Isolation_And_CRUD()
    {
        var runTag = Guid.NewGuid().ToString("N")[..8];
        var u1Id = await SeedUserAsync($"hist.u1.{runTag}@arasta-test.org.tr", "ArastaTest123", UserType.Customer);
        var u2Id = await SeedUserAsync($"hist.u2.{runTag}@arasta-test.org.tr", "ArastaTest123", UserType.Customer);

        try
        {
            var token1 = await LoginAsync($"hist.u1.{runTag}@arasta-test.org.tr", "ArastaTest123");
            var token2 = await LoginAsync($"hist.u2.{runTag}@arasta-test.org.tr", "ArastaTest123");

            using var c1 = _factory.CreateClient();
            c1.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token1);
            using var c2 = _factory.CreateClient();
            c2.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token2);

            var saveRes = await c1.PostAsJsonAsync("/api/v1/account/search-history", new SaveSearchHistoryRequest($"İğne Oyası {runTag}", "products", 3));
            Assert.Equal(HttpStatusCode.OK, saveRes.StatusCode);
            var saved = await saveRes.Content.ReadFromJsonAsync<SearchHistoryItemDto>();
            Assert.NotNull(saved);

            // u2 cannot delete u1's history item
            var crossDel = await c2.DeleteAsync($"/api/v1/account/search-history/{saved!.Id}");
            Assert.Equal(HttpStatusCode.NotFound, crossDel.StatusCode);

            // u1 sees item, u2 does not
            var list1 = await c1.GetStringAsync("/api/v1/account/search-history");
            var list2 = await c2.GetStringAsync("/api/v1/account/search-history");
            Assert.Contains(runTag, list1);
            Assert.DoesNotContain(runTag, list2);

            // u1 deletes item
            var delRes = await c1.DeleteAsync($"/api/v1/account/search-history/{saved.Id}");
            Assert.Equal(HttpStatusCode.NoContent, delRes.StatusCode);
        }
        finally
        {
            using var scope = _factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
            await db.SearchHistories.Where(h => h.UserId == u1Id || h.UserId == u2Id).ExecuteDeleteAsync();
            await db.Users.Where(u => u.Id == u1Id || u.Id == u2Id).ExecuteDeleteAsync();
        }
    }

    [Fact]
    public async Task PublicSearch_Enforces_RateLimiting()
    {
        using var limitedFactory = _factory.WithWebHostBuilder(builder =>
        {
            builder.UseSetting("Search:RateLimitPerMinute", "2");
        });

        using var client = limitedFactory.CreateClient();
        var r1 = await client.GetAsync("/api/v1/public/search/suggestions?q=cini");
        var r2 = await client.GetAsync("/api/v1/public/search/suggestions?q=seramik");
        var r3 = await client.GetAsync("/api/v1/public/search/suggestions?q=ahsap");

        Assert.Equal(HttpStatusCode.OK, r1.StatusCode);
        Assert.Equal(HttpStatusCode.OK, r2.StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, r3.StatusCode);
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
            FullName = "Search Test User",
            UserType = userType,
            IsActive = true
        };
        var result = await userManager.CreateAsync(user, password);
        Assert.True(result.Succeeded, string.Join(";", result.Errors.Select(e => e.Description)));
        return user.Id;
    }

    private async Task<string> LoginAsync(string email, string password)
    {
        var res = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        res.EnsureSuccessStatusCode();
        var auth = await res.Content.ReadFromJsonAsync<AuthTokenResponse>();
        Assert.NotNull(auth);
        return auth!.AccessToken;
    }
}
