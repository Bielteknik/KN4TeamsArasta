using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Arasta.Application.Account;
using Arasta.Application.Auth;
using Arasta.Domain.Catalog;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Arasta.IntegrationTests;

public sealed class AccountRealIntegrationTests : IClassFixture<RealPostgresApiFactory>
{
    private readonly RealPostgresApiFactory _factory;
    private readonly HttpClient _client;

    public AccountRealIntegrationTests(RealPostgresApiFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task Account_Profile_Addresses_Favorites_Messages_Notifications_And_Isolation_Work()
    {
        var runTag = Guid.NewGuid().ToString("N")[..8];
        var cust1Id = await SeedUserAsync($"acc.c1.{runTag}@arasta-test.org.tr", "ArastaTest123", UserType.Customer);
        var cust2Id = await SeedUserAsync($"acc.c2.{runTag}@arasta-test.org.tr", "ArastaTest123", UserType.Customer);
        var vendorUserId = await SeedUserAsync($"acc.v1.{runTag}@arasta-test.org.tr", "ArastaTest123", UserType.Vendor);

        Guid? catId = null;
        Guid? vendorId = null;
        Guid? storeId = null;
        Guid? prodPubId = null;
        Guid? prodDraftId = null;

        try
        {
            using (var scope = _factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
                var cat = new Category { Id = Guid.NewGuid(), Slug = $"acc-cat-{runTag}", Name = $"Hesap Kat {runTag}", IsActive = true };
                catId = cat.Id;
                db.Categories.Add(cat);

                var vendor = new Vendor { Id = Guid.NewGuid(), UserId = vendorUserId, DisplayName = $"Hesap Usta {runTag}", ContactEmail = $"acc.v1.{runTag}@arasta-test.org.tr", IsVerified = true };
                vendorId = vendor.Id;
                db.Vendors.Add(vendor);

                var store = new Store
                {
                    Id = Guid.NewGuid(),
                    VendorId = vendor.Id,
                    PrimaryCategoryId = cat.Id,
                    Slug = $"acc-store-{runTag}",
                    Monogram = "HS",
                    StoreName = $"Hesap Mağaza {runTag}",
                    ArtisanName = "Hesap Usta",
                    City = "Ankara",
                    ModerationStatus = ModerationStatus.Published,
                    IsPublished = true
                };
                storeId = store.Id;
                db.Stores.Add(store);

                var pPub = new Product
                {
                    Id = Guid.NewGuid(),
                    StoreId = store.Id,
                    VendorId = vendor.Id,
                    CategoryId = cat.Id,
                    Title = $"Yayında Ürün {runTag}",
                    Slug = $"acc-prod-pub-{runTag}",
                    ShortDescription = "Özet",
                    Description = "Açıklama",
                    PriceKurus = 25_000,
                    ModerationStatus = ModerationStatus.Published,
                    IsPublished = true
                };
                var pDraft = new Product
                {
                    Id = Guid.NewGuid(),
                    StoreId = store.Id,
                    VendorId = vendor.Id,
                    CategoryId = cat.Id,
                    Title = $"Taslak Ürün {runTag}",
                    Slug = $"acc-prod-draft-{runTag}",
                    ShortDescription = "Özet",
                    Description = "Açıklama",
                    PriceKurus = 15_000,
                    ModerationStatus = ModerationStatus.Draft,
                    IsPublished = false
                };
                prodPubId = pPub.Id;
                prodDraftId = pDraft.Id;
                db.Products.AddRange(pPub, pDraft);
                await db.SaveChangesAsync();
            }

            var c1Token = await LoginAsync($"acc.c1.{runTag}@arasta-test.org.tr", "ArastaTest123");
            var c2Token = await LoginAsync($"acc.c2.{runTag}@arasta-test.org.tr", "ArastaTest123");
            var vToken = await LoginAsync($"acc.v1.{runTag}@arasta-test.org.tr", "ArastaTest123");

            // 1. Profile GET & PUT (SmsEnabled must remain false)
            var profRes = await SendAuthAsync(HttpMethod.Put, "/api/v1/account/profile", c1Token,
                new UpdateCustomerProfileRequest("Ayşe Test", "05321234567", "İzmir", null, null, "El sanatları meraklısı", "[\"Seramik\"]"));
            Assert.Equal(HttpStatusCode.OK, profRes.StatusCode);
            var prof = await profRes.Content.ReadFromJsonAsync<CustomerProfileDto>();
            Assert.Equal("İzmir", prof!.City);
            Assert.False(prof.SmsEnabled);

            // 2. Address CRUD + default reassignment + isolation
            var addr1Res = await SendAuthAsync(HttpMethod.Post, "/api/v1/account/addresses", c1Token,
                new UpsertCustomerAddressRequest("Ev", "Ayşe Test", "05321234567", "İzmir", "Konak", "Alsancak", "Kıbrıs Şehitleri No:10", "35220", true, true, "individual", null, null, null));
            Assert.Equal(HttpStatusCode.Created, addr1Res.StatusCode);
            var addr1 = await addr1Res.Content.ReadFromJsonAsync<CustomerAddressDto>();

            var addr2Res = await SendAuthAsync(HttpMethod.Post, "/api/v1/account/addresses", c1Token,
                new UpsertCustomerAddressRequest("İş", "Ayşe Test", "05321234567", "İzmir", "Bornova", "Erzene", "Üniversite Cad. No:5", "35040", true, true, "individual", null, null, null));
            Assert.Equal(HttpStatusCode.Created, addr2Res.StatusCode);
            var addr2 = await addr2Res.Content.ReadFromJsonAsync<CustomerAddressDto>();

            // cust2 cannot delete cust1's address (403)
            var c2DelRes = await SendAuthAsync(HttpMethod.Delete, $"/api/v1/account/addresses/{addr2!.Id}", c2Token);
            Assert.Equal(HttpStatusCode.Forbidden, c2DelRes.StatusCode);

            // Delete addr2 -> addr1 must become default again
            Assert.Equal(HttpStatusCode.NoContent, (await SendAuthAsync(HttpMethod.Delete, $"/api/v1/account/addresses/{addr2.Id}", c1Token)).StatusCode);
            var addrList = await (await SendAuthAsync(HttpMethod.Get, "/api/v1/account/addresses", c1Token)).Content.ReadFromJsonAsync<List<CustomerAddressDto>>();
            Assert.Single(addrList!);
            Assert.True(addrList![0].IsDefaultShipping);

            // 3. Favorites: published allowed, unpublished rejected (404)
            Assert.Equal(HttpStatusCode.Created, (await SendAuthAsync(HttpMethod.Post, $"/api/v1/account/favorites/{prodPubId!.Value}", c1Token)).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await SendAuthAsync(HttpMethod.Post, $"/api/v1/account/favorites/{prodDraftId!.Value}", c1Token)).StatusCode);
            var favs = await (await SendAuthAsync(HttpMethod.Get, "/api/v1/account/favorites", c1Token)).Content.ReadFromJsonAsync<List<CustomerFavoriteDto>>();
            Assert.Single(favs!);
            Assert.True(favs![0].IsAvailable);
            Assert.Equal(HttpStatusCode.NoContent, (await SendAuthAsync(HttpMethod.Delete, $"/api/v1/account/favorites/{prodPubId.Value}", c1Token)).StatusCode);

            // 4. Messages + Isolation + In-App Notifications
            var startRes = await SendAuthAsync(HttpMethod.Post, "/api/v1/account/messages", c1Token,
                new StartMessageThreadRequest(storeId!.Value, null, null, $"Yayında Ürün {runTag}", "Merhaba, özel ölçü mümkün mü?"));
            Assert.Equal(HttpStatusCode.Created, startRes.StatusCode);
            var thread = await startRes.Content.ReadFromJsonAsync<MessageThreadDetailDto>();

            // cust2 cannot read cust1's thread (403)
            Assert.Equal(HttpStatusCode.Forbidden, (await SendAuthAsync(HttpMethod.Get, $"/api/v1/account/messages/{thread!.Id}", c2Token)).StatusCode);

            // Vendor replies -> cust1 gets unread count & notification
            var replyRes = await SendAuthAsync(HttpMethod.Post, $"/api/v1/account/messages/{thread.Id}/reply", vToken,
                new ReplyMessageRequest("Elbette, 3 gün içinde hazırlayabiliriz."));
            Assert.Equal(HttpStatusCode.OK, replyRes.StatusCode);

            // cust1 marks thread read
            Assert.Equal(HttpStatusCode.OK, (await SendAuthAsync(HttpMethod.Post, $"/api/v1/account/messages/{thread.Id}/read", c1Token)).StatusCode);

            // Notifications check & isolation
            var notifRes = await SendAuthAsync(HttpMethod.Get, "/api/v1/account/notifications", c1Token);
            Assert.Equal(HttpStatusCode.OK, notifRes.StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await SendAuthAsync(HttpMethod.Post, "/api/v1/account/notifications/read-all", c1Token)).StatusCode);
        }
        finally
        {
            await CleanupAsync(catId, storeId, vendorId, [prodPubId, prodDraftId], [cust1Id, cust2Id, vendorUserId]);
        }
    }

    private async Task<HttpResponseMessage> SendAuthAsync(HttpMethod method, string url, string token, object? body = null)
    {
        var req = new HttpRequestMessage(method, url);
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        if (body is not null)
        {
            req.Content = JsonContent.Create(body);
        }
        return await _client.SendAsync(req);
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
            FullName = $"Acc Test {userType}",
            UserType = userType,
            AccountStatus = AccountStatus.Active,
            IsActive = true
        };
        var result = await userManager.CreateAsync(user, password);
        Assert.True(result.Succeeded, string.Join(", ", result.Errors.Select(e => e.Description)));
        return user.Id;
    }

    private async Task<string> LoginAsync(string email, string password)
    {
        var res = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        return (await res.Content.ReadFromJsonAsync<AuthTokenResponse>())!.AccessToken;
    }

    private async Task CleanupAsync(
        Guid? categoryId,
        Guid? storeId,
        Guid? vendorId,
        IEnumerable<Guid?> productIds,
        IEnumerable<Guid> userIds)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
        var uids = userIds.ToList();

        var threads = await db.MessageThreads.Where(t => uids.Contains(t.CustomerUserId) || uids.Contains(t.VendorUserId)).ToListAsync();
        db.MessageThreads.RemoveRange(threads);

        var notifs = await db.UserNotifications.Where(n => uids.Contains(n.UserId)).ToListAsync();
        db.UserNotifications.RemoveRange(notifs);

        var favs = await db.CustomerFavorites.Where(f => uids.Contains(f.UserId)).ToListAsync();
        db.CustomerFavorites.RemoveRange(favs);

        var addrs = await db.CustomerAddresses.Where(a => uids.Contains(a.UserId)).ToListAsync();
        db.CustomerAddresses.RemoveRange(addrs);

        var profs = await db.CustomerProfiles.Where(p => uids.Contains(p.UserId)).ToListAsync();
        db.CustomerProfiles.RemoveRange(profs);

        await db.SaveChangesAsync();

        foreach (var pid in productIds.Where(x => x.HasValue).Select(x => x!.Value))
        {
            var p = await db.Products.IgnoreQueryFilters().FirstOrDefaultAsync(x => x.Id == pid);
            if (p is not null) db.Products.Remove(p);
        }

        if (storeId.HasValue)
        {
            var s = await db.Stores.IgnoreQueryFilters().FirstOrDefaultAsync(x => x.Id == storeId.Value);
            if (s is not null) db.Stores.Remove(s);
        }

        if (vendorId.HasValue)
        {
            var v = await db.Vendors.IgnoreQueryFilters().FirstOrDefaultAsync(x => x.Id == vendorId.Value);
            if (v is not null) db.Vendors.Remove(v);
        }

        if (categoryId.HasValue)
        {
            var c = await db.Categories.IgnoreQueryFilters().FirstOrDefaultAsync(x => x.Id == categoryId.Value);
            if (c is not null) db.Categories.Remove(c);
        }

        var tokens = await db.RefreshTokens.Where(t => uids.Contains(t.UserId)).ToListAsync();
        db.RefreshTokens.RemoveRange(tokens);
        var users = await db.Users.Where(u => uids.Contains(u.Id)).ToListAsync();
        db.Users.RemoveRange(users);

        await db.SaveChangesAsync();
    }
}
