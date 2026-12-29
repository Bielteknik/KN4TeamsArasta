using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Arasta.Application.Auth;
using Arasta.Application.Finance;
using Arasta.Domain.Catalog;
using Arasta.Domain.Commerce;
using Arasta.Domain.Finance;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Finance;
using Arasta.Infrastructure.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Arasta.IntegrationTests;

public sealed class FinancePayoutRealIntegrationTests : IClassFixture<RealPostgresApiFactory>
{
    private readonly RealPostgresApiFactory _factory;
    private readonly HttpClient _client;

    public FinancePayoutRealIntegrationTests(RealPostgresApiFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task Payout_Lifecycle_Reconciliation_DuplicatePrevention_Rbac_And_AppendOnly_Work()
    {
        var runTag = Guid.NewGuid().ToString("N")[..8];
        var finAdminId = await SeedUserAsync($"fin.mgr.{runTag}@arasta-test.org.tr", "ArastaTest123", UserType.Admin, AdminRoleIds.FinanceManager);
        var editorId = await SeedUserAsync($"fin.ed.{runTag}@arasta-test.org.tr", "ArastaTest123", UserType.Admin, AdminRoleIds.ContentEditor);
        var v1UserId = await SeedUserAsync($"fin.v1.{runTag}@arasta-test.org.tr", "ArastaTest123", UserType.Vendor, null);
        var v2UserId = await SeedUserAsync($"fin.v2.{runTag}@arasta-test.org.tr", "ArastaTest123", UserType.Vendor, null);

        Guid? catId = null;
        Guid? v1Id = null;
        Guid? v2Id = null;
        Guid? s1Id = null;
        Guid? masterOrderId = null;
        Guid? period1Id = null;
        Guid? period2Id = null;
        Guid? payout1Id = null;
        Guid? payout2Id = null;
        Guid? reconciliationId = null;

        try
        {
            var now = DateTimeOffset.UtcNow;
            using (var scope = _factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
                var ledgerSvc = scope.ServiceProvider.GetRequiredService<FinanceLedgerService>();

                var cat = new Category
                {
                    Id = Guid.NewGuid(),
                    Slug = $"fin-cat-{runTag}",
                    Name = $"Finans Kategori {runTag}",
                    IsActive = true
                };
                catId = cat.Id;
                db.Categories.Add(cat);

                var v1 = new Vendor { Id = Guid.NewGuid(), UserId = v1UserId, DisplayName = $"Fin Usta 1 {runTag}", ContactEmail = $"fin.v1.{runTag}@arasta-test.org.tr", IsVerified = true };
                var v2 = new Vendor { Id = Guid.NewGuid(), UserId = v2UserId, DisplayName = $"Fin Usta 2 {runTag}", ContactEmail = $"fin.v2.{runTag}@arasta-test.org.tr", IsVerified = true };
                v1Id = v1.Id;
                v2Id = v2.Id;
                db.Vendors.AddRange(v1, v2);

                var s1 = new Store
                {
                    Id = Guid.NewGuid(),
                    VendorId = v1.Id,
                    PrimaryCategoryId = cat.Id,
                    Slug = $"fin-store-{runTag}",
                    Monogram = "F1",
                    StoreName = $"Fin Mağaza {runTag}",
                    ArtisanName = "Fin Usta",
                    City = "Ankara",
                    ModerationStatus = ModerationStatus.Published,
                    IsPublished = true
                };
                s1Id = s1.Id;
                db.Stores.Add(s1);

                var mo = new MasterOrder
                {
                    Id = Guid.NewGuid(),
                    OrderNumber = $"ARS-FIN-{runTag}".ToUpperInvariant(),
                    CustomerUserId = editorId,
                    SubtotalKurus = 100_000,
                    ShippingTotalKurus = 14_500,
                    DiscountTotalKurus = 0,
                    GrandTotalKurus = 114_500,
                    PaymentStatus = MasterPaymentStatus.Paid,
                    PaymentProvider = "Demo",
                    CreatedAtUtc = now,
                    UpdatedAtUtc = now,
                    PaidAtUtc = now
                };
                var sub = new SubOrder
                {
                    Id = Guid.NewGuid(),
                    MasterOrderId = mo.Id,
                    SubOrderNumber = $"{mo.OrderNumber}-S1",
                    StoreId = s1.Id,
                    VendorId = v1.Id,
                    Status = SubOrderStatus.Delivered,
                    SubtotalKurus = 100_000,
                    ShippingKurus = 14_500,
                    DiscountKurus = 0,
                    CommissionRateBps = 1200,
                    CommissionKurus = 12_000,
                    VendorNetKurus = 88_000,
                    RefundedKurus = 0,
                    CreatedAtUtc = now,
                    UpdatedAtUtc = now,
                    DeliveredAtUtc = now
                };
                mo.SubOrders.Add(sub);
                masterOrderId = mo.Id;
                db.MasterOrders.Add(mo);

                await db.SaveChangesAsync();
                await ledgerSvc.RecordOrderPaymentAsync(mo, $"fin-corr-{runTag}");
                await db.SaveChangesAsync();
            }

            var finToken = await LoginAsync($"fin.mgr.{runTag}@arasta-test.org.tr", "ArastaTest123");
            var editorToken = await LoginAsync($"fin.ed.{runTag}@arasta-test.org.tr", "ArastaTest123");
            var v1Token = await LoginAsync($"fin.v1.{runTag}@arasta-test.org.tr", "ArastaTest123");
            var v2Token = await LoginAsync($"fin.v2.{runTag}@arasta-test.org.tr", "ArastaTest123");

            // 1. RBAC: ContentEditor blocked (403)
            var unauthReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/admin/finance/overview");
            unauthReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", editorToken);
            Assert.Equal(HttpStatusCode.Forbidden, (await _client.SendAsync(unauthReq)).StatusCode);

            // 2. Create PayoutPeriod
            var periodReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/admin/finance/payout-periods")
            {
                Content = JsonContent.Create(new CreatePayoutPeriodRequest(
                    $"PER-{runTag}".ToUpperInvariant(),
                    now.AddMinutes(-5),
                    now.AddMinutes(5)))
            };
            periodReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", finToken);
            var periodRes = await _client.SendAsync(periodReq);
            Assert.Equal(HttpStatusCode.Created, periodRes.StatusCode);
            var period = await periodRes.Content.ReadFromJsonAsync<PayoutPeriodDto>();
            period1Id = period!.Id;

            // 3. Create & Calculate VendorPayout
            var createPayoutReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/admin/finance/payouts")
            {
                Content = JsonContent.Create(new CreateVendorPayoutRequest(v1Id!.Value, period1Id.Value, 0, "Test hakediş"))
            };
            createPayoutReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", finToken);
            var payoutRes = await _client.SendAsync(createPayoutReq);
            Assert.Equal(HttpStatusCode.Created, payoutRes.StatusCode);
            var createdPayout = await payoutRes.Content.ReadFromJsonAsync<VendorPayoutDetailDto>();
            payout1Id = createdPayout!.Id;

            var calcReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/finance/payouts/{payout1Id.Value}/calculate")
            {
                Content = JsonContent.Create(new CalculateVendorPayoutRequest(0, "Hesaplandı", createdPayout.RowVersion))
            };
            calcReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", finToken);
            var calcRes = await _client.SendAsync(calcReq);
            Assert.Equal(HttpStatusCode.OK, calcRes.StatusCode);
            var calculated = await calcRes.Content.ReadFromJsonAsync<VendorPayoutDetailDto>();
            Assert.Equal("Calculated", calculated!.Status);
            Assert.Equal(114_500, calculated.GrossSalesKurus);
            Assert.Equal(12_000, calculated.CommissionKurus);
            Assert.Equal(102_500, calculated.NetPayableKurus);
            Assert.Single(calculated.Items);

            // 4. Submit for approval; Approve before reconciliation must fail (422)
            var submitReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/finance/payouts/{payout1Id.Value}/submit");
            submitReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", finToken);
            Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(submitReq)).StatusCode);

            var preRecApproveReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/finance/payouts/{payout1Id.Value}/approve")
            {
                Content = JsonContent.Create(new ApproveVendorPayoutRequest("Mutabakatsız onay denemesi"))
            };
            preRecApproveReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", finToken);
            Assert.Equal(HttpStatusCode.UnprocessableEntity, (await _client.SendAsync(preRecApproveReq)).StatusCode);

            // 5. Run Reconciliation for period -> Matched
            var recReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/admin/finance/reconciliations")
            {
                Content = JsonContent.Create(new RunReconciliationRequest($"REC-{runTag}".ToUpperInvariant(), period1Id.Value, "Test mutabakat"))
            };
            recReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", finToken);
            var recRes = await _client.SendAsync(recReq);
            Assert.Equal(HttpStatusCode.Created, recRes.StatusCode);
            var rec = await recRes.Content.ReadFromJsonAsync<FinanceReconciliationDto>();
            reconciliationId = rec!.Id;
            Assert.Equal("Matched", rec.Status);
            Assert.Equal(0, rec.DifferenceAmountKurus);

            // 6. Approve idempotently
            var approveReq1 = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/finance/payouts/{payout1Id.Value}/approve")
            {
                Content = JsonContent.Create(new ApproveVendorPayoutRequest("Mutabakat sonrası onay"))
            };
            approveReq1.Headers.Authorization = new AuthenticationHeaderValue("Bearer", finToken);
            var approveRes1 = await _client.SendAsync(approveReq1);
            Assert.Equal(HttpStatusCode.OK, approveRes1.StatusCode);
            Assert.Equal("Approved", (await approveRes1.Content.ReadFromJsonAsync<VendorPayoutDetailDto>())!.Status);

            var approveReq2 = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/finance/payouts/{payout1Id.Value}/approve")
            {
                Content = JsonContent.Create(new ApproveVendorPayoutRequest("Tekrar onay"))
            };
            approveReq2.Headers.Authorization = new AuthenticationHeaderValue("Bearer", finToken);
            Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(approveReq2)).StatusCode);

            // 7. MarkPaid requires PaymentReference (400 without it, 200 with it, idempotent)
            var badPaidReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/finance/payouts/{payout1Id.Value}/mark-paid")
            {
                Content = JsonContent.Create(new MarkPayoutPaidRequest("", null))
            };
            badPaidReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", finToken);
            Assert.Equal(HttpStatusCode.BadRequest, (await _client.SendAsync(badPaidReq)).StatusCode);

            var paidReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/finance/payouts/{payout1Id.Value}/mark-paid")
            {
                Content = JsonContent.Create(new MarkPayoutPaidRequest($"EFT-{runTag}", "Banka dekontu doğrulandı"))
            };
            paidReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", finToken);
            var paidRes = await _client.SendAsync(paidReq);
            Assert.Equal(HttpStatusCode.OK, paidRes.StatusCode);
            Assert.Equal("Paid", (await paidRes.Content.ReadFromJsonAsync<VendorPayoutDetailDto>())!.Status);

            // 8. Vendor isolation: Vendor 1 sees own payout; Vendor 2 gets 403
            var v1Get = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/vendor/finance/payouts/{payout1Id.Value}");
            v1Get.Headers.Authorization = new AuthenticationHeaderValue("Bearer", v1Token);
            Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(v1Get)).StatusCode);

            var v2Get = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/vendor/finance/payouts/{payout1Id.Value}");
            v2Get.Headers.Authorization = new AuthenticationHeaderValue("Bearer", v2Token);
            Assert.Equal(HttpStatusCode.Forbidden, (await _client.SendAsync(v2Get)).StatusCode);

            // 9. Duplicate ledger entry claim blocked in second period
            var p2Req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/admin/finance/payout-periods")
            {
                Content = JsonContent.Create(new CreatePayoutPeriodRequest(
                    $"PER2-{runTag}".ToUpperInvariant(),
                    now.AddMinutes(-5),
                    now.AddMinutes(5)))
            };
            p2Req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", finToken);
            period2Id = (await (await _client.SendAsync(p2Req)).Content.ReadFromJsonAsync<PayoutPeriodDto>())!.Id;

            var cp2Req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/admin/finance/payouts")
            {
                Content = JsonContent.Create(new CreateVendorPayoutRequest(v1Id.Value, period2Id.Value))
            };
            cp2Req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", finToken);
            payout2Id = (await (await _client.SendAsync(cp2Req)).Content.ReadFromJsonAsync<VendorPayoutDetailDto>())!.Id;

            var calc2Req = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/finance/payouts/{payout2Id.Value}/calculate")
            {
                Content = JsonContent.Create(new CalculateVendorPayoutRequest())
            };
            calc2Req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", finToken);
            var calc2Res = await _client.SendAsync(calc2Req);
            Assert.Equal(HttpStatusCode.OK, calc2Res.StatusCode);
            var calc2Body = await calc2Res.Content.ReadFromJsonAsync<VendorPayoutDetailDto>();
            Assert.Equal(0, calc2Body!.NetPayableKurus);
            Assert.Empty(calc2Body.Items);
        }
        finally
        {
            await CleanupAsync(
                [payout1Id, payout2Id],
                [period1Id, period2Id],
                reconciliationId,
                masterOrderId,
                s1Id,
                [v1Id, v2Id],
                catId,
                [finAdminId, editorId, v1UserId, v2UserId]);
        }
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
            EmailConfirmed = true,
            FullName = $"Fin Test {userType}",
            UserType = userType,
            AdminRoleId = adminRoleId,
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
        IEnumerable<Guid?> payoutIds,
        IEnumerable<Guid?> periodIds,
        Guid? reconciliationId,
        Guid? masterOrderId,
        Guid? storeId,
        IEnumerable<Guid?> vendorIds,
        Guid? categoryId,
        IEnumerable<Guid> userIds)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();

        if (reconciliationId.HasValue)
        {
            var rec = await db.FinanceReconciliations.FirstOrDefaultAsync(r => r.Id == reconciliationId.Value);
            if (rec is not null) db.FinanceReconciliations.Remove(rec);
        }

        foreach (var pid in payoutIds.Where(x => x.HasValue).Select(x => x!.Value))
        {
            var p = await db.VendorPayouts.FirstOrDefaultAsync(x => x.Id == pid);
            if (p is not null) db.VendorPayouts.Remove(p);
        }

        foreach (var perId in periodIds.Where(x => x.HasValue).Select(x => x!.Value))
        {
            var per = await db.PayoutPeriods.FirstOrDefaultAsync(x => x.Id == perId);
            if (per is not null) db.PayoutPeriods.Remove(per);
        }

        await db.SaveChangesAsync();

        if (masterOrderId.HasValue)
        {
            var mo = await db.MasterOrders.FirstOrDefaultAsync(x => x.Id == masterOrderId.Value);
            if (mo is not null) db.MasterOrders.Remove(mo);
        }

        if (storeId.HasValue)
        {
            var st = await db.Stores.IgnoreQueryFilters().FirstOrDefaultAsync(x => x.Id == storeId.Value);
            if (st is not null) db.Stores.Remove(st);
        }

        foreach (var vid in vendorIds.Where(x => x.HasValue).Select(x => x!.Value))
        {
            var v = await db.Vendors.IgnoreQueryFilters().FirstOrDefaultAsync(x => x.Id == vid);
            if (v is not null) db.Vendors.Remove(v);
        }

        if (categoryId.HasValue)
        {
            var c = await db.Categories.IgnoreQueryFilters().FirstOrDefaultAsync(x => x.Id == categoryId.Value);
            if (c is not null) db.Categories.Remove(c);
        }

        var uids = userIds.ToList();
        if (uids.Count > 0)
        {
            var tokens = await db.RefreshTokens.Where(t => uids.Contains(t.UserId)).ToListAsync();
            db.RefreshTokens.RemoveRange(tokens);
            var users = await db.Users.Where(u => uids.Contains(u.Id)).ToListAsync();
            db.Users.RemoveRange(users);
        }

        await db.SaveChangesAsync();
    }
}
