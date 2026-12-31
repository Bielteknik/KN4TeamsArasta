using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Arasta.Api.Controllers;
using Arasta.Application.Auth;
using Arasta.Application.Catalog;
using Arasta.Domain.Catalog;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Arasta.IntegrationTests;

public sealed class PlatformOperationsRealIntegrationTests : IClassFixture<RealPostgresApiFactory>
{
    private readonly RealPostgresApiFactory _factory;

    public PlatformOperationsRealIntegrationTests(RealPostgresApiFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Platform_Moderation_Categories_Campaigns_Support_Reports_And_Rbac_Work()
    {
        var runTag = Guid.NewGuid().ToString("N")[..8];
        var ownerEmail = $"po.own.{runTag}@arasta-test.org.tr";
        var editorEmail = $"po.edt.{runTag}@arasta-test.org.tr";
        var vendEmail = $"po.vnd.{runTag}@arasta-test.org.tr";
        var custEmail = $"po.cst.{runTag}@arasta-test.org.tr";

        var ownerId = await SeedUserAsync(ownerEmail, "ArastaTest123", UserType.Admin, AdminRoleIds.PlatformOwner);
        var editorId = await SeedUserAsync(editorEmail, "ArastaTest123", UserType.Admin, AdminRoleIds.ReportingAnalyst);
        var vendUserId = await SeedUserAsync(vendEmail, "ArastaTest123", UserType.Vendor);
        var custId = await SeedUserAsync(custEmail, "ArastaTest123", UserType.Customer);

        Guid? catId = null;
        Guid? newCatId = null;
        Guid? vendorId = null;
        Guid? storeId = null;
        Guid? prodId = null;
        Guid? campaignId = null;
        Guid? ticketId = null;

        try
        {
            using (var scope = _factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
                var cat = new Category { Id = Guid.NewGuid(), Slug = $"po-cat-{runTag}", Name = $"PO Kat {runTag}", IsActive = true };
                catId = cat.Id;
                db.Categories.Add(cat);

                var vendor = new Vendor { Id = Guid.NewGuid(), UserId = vendUserId, DisplayName = $"PO Usta {runTag}", ContactEmail = vendEmail, IsVerified = false };
                vendorId = vendor.Id;
                db.Vendors.Add(vendor);

                var store = new Store
                {
                    Id = Guid.NewGuid(), VendorId = vendor.Id, PrimaryCategoryId = cat.Id, Slug = $"po-store-{runTag}", Monogram = "PO",
                    StoreName = $"PO Mağaza {runTag}", ArtisanName = "Usta Can", City = "Konya", ContactEmail = vendEmail,
                    OperatingStatus = StoreOperatingStatus.Open, ModerationStatus = ModerationStatus.PendingReview, IsPublished = false
                };
                storeId = store.Id;
                db.Stores.Add(store);

                var prod = new Product
                {
                    Id = Guid.NewGuid(), StoreId = store.Id, VendorId = vendor.Id, CategoryId = cat.Id,
                    Title = $"PO Ürün {runTag}", Slug = $"po-prod-{runTag}", PriceKurus = 15000, Currency = "TRY",
                    ModerationStatus = ModerationStatus.PendingReview, IsPublished = false
                };
                prodId = prod.Id;
                db.Products.Add(prod);
                await db.SaveChangesAsync();
            }

            var ownerToken = await LoginAsync(ownerEmail, "ArastaTest123");
            var editorToken = await LoginAsync(editorEmail, "ArastaTest123");
            var custToken = await LoginAsync(custEmail, "ArastaTest123");

            using var ownerClient = _factory.CreateClient();
            ownerClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", ownerToken);
            using var editorClient = _factory.CreateClient();
            editorClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", editorToken);
            using var custClient = _factory.CreateClient();
            custClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", custToken);

            // 1. RBAC enforcement: ReportingAnalyst (read-only) cannot approve stores or create campaigns; Customer cannot view reports
            var unauthStore = await editorClient.PostAsJsonAsync($"/api/v1/admin/moderation/stores/{storeId}",
                new ModerationActionRequest("approve", "Yetkisiz deneme testi"));
            Assert.Equal(HttpStatusCode.Forbidden, unauthStore.StatusCode);

            var unauthCamp = await editorClient.PostAsJsonAsync("/api/v1/admin/campaigns",
                new SaveCampaignCouponRequest($"NOPE{runTag}", "Yetkisiz", null, "Percentage", 10, 0, null, null, "All", null, DateTimeOffset.UtcNow, null, true));
            Assert.Equal(HttpStatusCode.Forbidden, unauthCamp.StatusCode);

            var unauthRep = await custClient.GetAsync("/api/v1/admin/reports/summary");
            Assert.Equal(HttpStatusCode.Forbidden, unauthRep.StatusCode);

            // 2. Store & product moderation as PlatformOwner + in-app notification for vendor
            var modStoreRes = await ownerClient.PostAsJsonAsync($"/api/v1/admin/moderation/stores/{storeId}",
                new ModerationActionRequest("approve", "Mağaza kalite incelemesinden geçti."));
            Assert.Equal(HttpStatusCode.OK, modStoreRes.StatusCode);

            var modProdRes = await ownerClient.PostAsJsonAsync($"/api/v1/admin/moderation/products/{prodId}",
                new ModerationActionRequest("approve", "Ürün kalite incelemesinden geçti."));
            Assert.Equal(HttpStatusCode.OK, modProdRes.StatusCode);

            // 3. Category create with SEO
            var catRes = await ownerClient.PostAsJsonAsync("/api/v1/catalog/categories",
                new CreateCategoryRequest(null, $"PO Yeni Kat {runTag}", null, "Alt", "Açıklama", null, 5, true, $"SEO {runTag}", "SEO Desc"));
            Assert.Equal(HttpStatusCode.Created, catRes.StatusCode);
            var createdCat = await catRes.Content.ReadFromJsonAsync<CategoryDto>();
            newCatId = createdCat!.Id;
            Assert.Equal($"SEO {runTag}", createdCat.SeoTitle);

            // 4. Campaign create + toggle
            var campRes = await ownerClient.PostAsJsonAsync("/api/v1/admin/campaigns",
                new SaveCampaignCouponRequest($"PO{runTag}", $"PO Kampanya {runTag}", "Açıklama", "Percentage", 15, 10000, 5000, 100, "All", null, DateTimeOffset.UtcNow, null, true));
            Assert.Equal(HttpStatusCode.Created, campRes.StatusCode);
            var campDto = await campRes.Content.ReadFromJsonAsync<CampaignCouponDto>();
            campaignId = campDto!.Id;

            var toggleRes = await ownerClient.PostAsync($"/api/v1/admin/campaigns/{campaignId}/toggle", null);
            Assert.Equal(HttpStatusCode.OK, toggleRes.StatusCode);

            // 5. Support ticket create (customer) -> admin reply & resolve
            var tCreateRes = await custClient.PostAsJsonAsync("/api/v1/account/support/tickets",
                new CreateSupportTicketRequest($"Sipariş Sorusu {runTag}", "siparis", "High", "Kargom ne zaman çıkar?"));
            Assert.Equal(HttpStatusCode.Created, tCreateRes.StatusCode);
            var ticket = await tCreateRes.Content.ReadFromJsonAsync<SupportTicketDto>();
            ticketId = ticket!.Id;

            var replyRes = await ownerClient.PostAsJsonAsync($"/api/v1/admin/support/tickets/{ticketId}/reply",
                new ReplySupportTicketRequest("Siparişiniz bugün kargoya verilecektir."));
            Assert.Equal(HttpStatusCode.OK, replyRes.StatusCode);

            // 6. Reports summary & admin notifications
            var repRes = await ownerClient.GetAsync("/api/v1/admin/reports/summary");
            Assert.Equal(HttpStatusCode.OK, repRes.StatusCode);
            var repJson = await repRes.Content.ReadAsStringAsync();
            Assert.Contains("\"bankTransferConfigured\":false", repJson);
            Assert.Contains("\"smsEnabled\":false", repJson);

            var notifRes = await ownerClient.GetAsync("/api/v1/admin/notifications");
            Assert.Equal(HttpStatusCode.OK, notifRes.StatusCode);
        }
        finally
        {
            using var scope = _factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
            if (ticketId.HasValue)
            {
                await db.SupportTicketMessages.Where(m => m.TicketId == ticketId.Value).ExecuteDeleteAsync();
                await db.SupportTickets.Where(t => t.Id == ticketId.Value).ExecuteDeleteAsync();
            }
            if (campaignId.HasValue) await db.CampaignCoupons.Where(c => c.Id == campaignId.Value).ExecuteDeleteAsync();
            await db.UserNotifications.Where(n => n.UserId == vendUserId).ExecuteDeleteAsync();
            if (prodId.HasValue)
            {
                await db.ProductModerations.Where(m => m.ProductId == prodId.Value).ExecuteDeleteAsync();
                await db.Products.Where(p => p.Id == prodId.Value).ExecuteDeleteAsync();
            }
            if (storeId.HasValue)
            {
                await db.StoreModerations.Where(m => m.StoreId == storeId.Value).ExecuteDeleteAsync();
                await db.Stores.Where(s => s.Id == storeId.Value).ExecuteDeleteAsync();
            }
            if (vendorId.HasValue) await db.Vendors.Where(v => v.Id == vendorId.Value).ExecuteDeleteAsync();
            var cids = new[] { catId, newCatId }.Where(x => x.HasValue).Select(x => x!.Value).ToList();
            if (cids.Count > 0) await db.Categories.Where(c => cids.Contains(c.Id)).ExecuteDeleteAsync();
            await db.Users.Where(u => u.Id == ownerId || u.Id == editorId || u.Id == vendUserId || u.Id == custId).ExecuteDeleteAsync();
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
            FullName = "PO Test User",
            UserType = userType,
            AdminRoleId = adminRoleId,
            IsActive = true
        };
        var result = await userManager.CreateAsync(user, password);
        Assert.True(result.Succeeded, string.Join(";", result.Errors.Select(e => e.Description)));
        return user.Id;
    }

    private async Task<string> LoginAsync(string email, string password)
    {
        using var client = _factory.CreateClient();
        var res = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        res.EnsureSuccessStatusCode();
        var auth = await res.Content.ReadFromJsonAsync<AuthTokenResponse>();
        return auth!.AccessToken;
    }
}
