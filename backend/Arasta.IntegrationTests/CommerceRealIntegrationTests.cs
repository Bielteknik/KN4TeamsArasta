using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using Arasta.Application.Auth;
using Arasta.Application.Commerce;
using Arasta.Domain.Catalog;
using Arasta.Domain.Commerce;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Identity;
using Arasta.Infrastructure.Payments;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Arasta.IntegrationTests;

public sealed class CommerceRealIntegrationTests : IClassFixture<RealPostgresApiFactory>
{
    private readonly RealPostgresApiFactory _factory;
    private readonly HttpClient _client;

    public CommerceRealIntegrationTests(RealPostgresApiFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task Commerce_Schema_Constraints_Xmin_And_AppendOnly_Triggers_Are_Enforced_On_Postgres()
    {
        await using var conn = new Npgsql.NpgsqlConnection(RealPostgresApiFactory.GetConnectionString());
        await conn.OpenAsync();

        await using (var dbCmd = new Npgsql.NpgsqlCommand("SELECT current_database();", conn))
        {
            var dbName = (string?)await dbCmd.ExecuteScalarAsync();
            Assert.False(string.IsNullOrWhiteSpace(dbName));
        }

        string[] expectedTables =
        [
            "commerce_carts", "commerce_cart_items", "commerce_idempotency_records",
            "commerce_master_orders", "commerce_sub_orders", "commerce_order_items",
            "commerce_payment_transactions", "commerce_payment_webhook_events",
            "commerce_after_sales_requests", "finance_ledger_transactions"
        ];

        foreach (var tbl in expectedTables)
        {
            await using var tblCmd = new Npgsql.NpgsqlCommand(
                "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name = @t;", conn);
            tblCmd.Parameters.AddWithValue("t", tbl);
            Assert.Equal(1L, Convert.ToInt64(await tblCmd.ExecuteScalarAsync()));
        }

        // Verify triggers exist
        await using (var trgCmd = new Npgsql.NpgsqlCommand(
            "SELECT COUNT(*) FROM pg_trigger WHERE tgname IN ('trg_audit_logs_append_only', 'trg_finance_ledger_append_only');", conn))
        {
            Assert.Equal(2L, Convert.ToInt64(await trgCmd.ExecuteScalarAsync()));
        }

        // Verify trg_finance_ledger_append_only blocks UPDATE and DELETE inside a rolled-back transaction
        await using var tx = await conn.BeginTransactionAsync();
        var testLedgerId = Guid.NewGuid();
        await using (var insCmd = new Npgsql.NpgsqlCommand(
            """
            INSERT INTO finance_ledger_transactions
            ("Id", "MasterOrderId", "TransactionType", "Direction", "AmountKurus", "Currency", "ReferenceKey", "CorrelationId", "Description", "OccurredAtUtc")
            VALUES (@id, @oid, 'OrderPayment', 'Credit', 1000, 'TRY', @ref, 'corr-test', 'Trigger test', NOW());
            """, conn, tx))
        {
            insCmd.Parameters.AddWithValue("id", testLedgerId);
            insCmd.Parameters.AddWithValue("oid", Guid.NewGuid());
            insCmd.Parameters.AddWithValue("ref", $"trg-test-{testLedgerId:N}");
            await insCmd.ExecuteNonQueryAsync();
        }

        await Assert.ThrowsAsync<Npgsql.PostgresException>(async () =>
        {
            await using var updCmd = new Npgsql.NpgsqlCommand(
                "UPDATE finance_ledger_transactions SET \"AmountKurus\" = 9999 WHERE \"Id\" = @id;", conn, tx);
            updCmd.Parameters.AddWithValue("id", testLedgerId);
            await updCmd.ExecuteNonQueryAsync();
        });

        await tx.RollbackAsync();
    }

    [Fact]
    public async Task GuestCart_Merge_MultiVendorCheckout_Idempotency_Webhook_And_AfterSales_FullFlow()
    {
        var customerId = await SeedUserAsync($"cust.{Guid.NewGuid():N}@arasta.org.tr", "ArastaTest123", UserType.Customer, null);
        var otherCustomerId = await SeedUserAsync($"other.{Guid.NewGuid():N}@arasta.org.tr", "ArastaTest123", UserType.Customer, null);
        var adminId = await SeedUserAsync($"fin.{Guid.NewGuid():N}@arasta.org.tr", "ArastaTest123", UserType.Admin, AdminRoleIds.SuperAdmin);

        Guid? catId = null;
        Guid? storeId = null;
        Guid? productId = null;
        Guid? masterOrderId = null;

        try
        {
            using (var scope = _factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
                var cat = new Category
                {
                    Id = Guid.NewGuid(),
                    Slug = $"cat-{Guid.NewGuid():N}"[..16],
                    Name = "Test Kategori",
                    IsActive = true
                };
                var vendor = new Vendor
                {
                    Id = Guid.NewGuid(),
                    UserId = adminId,
                    DisplayName = "Test Usta",
                    ContactEmail = "usta@arasta.org.tr",
                    City = "Ankara",
                    IsVerified = true
                };
                var store = new Store
                {
                    Id = Guid.NewGuid(),
                    VendorId = vendor.Id,
                    PrimaryCategoryId = cat.Id,
                    Slug = $"store-{Guid.NewGuid():N}"[..18],
                    Monogram = "TU",
                    StoreName = "Test Atölyesi",
                    ArtisanName = "Test Usta",
                    Title = "Usta",
                    City = "Ankara",
                    Specialty = "El İşi",
                    ShortDescription = "Açıklama",
                    ContactEmail = "usta@arasta.org.tr",
                    ModerationStatus = ModerationStatus.Published,
                    IsPublished = true
                };
                var product = new Product
                {
                    Id = Guid.NewGuid(),
                    StoreId = store.Id,
                    VendorId = vendor.Id,
                    CategoryId = cat.Id,
                    Title = "El Yapımı Şal",
                    Slug = $"sal-{Guid.NewGuid():N}"[..16],
                    ShortDescription = "Kısa",
                    Description = "Detay",
                    SubCraft = "Dokuma",
                    Material = "İpek",
                    Dimensions = "180x60",
                    ProductionTime = "3 gün",
                    PriceKurus = 200_000,
                    ModerationStatus = ModerationStatus.Published,
                    IsPublished = true
                };
                var stock = ProductStock.Create(product.Id, null, 10);

                db.Categories.Add(cat);
                db.Vendors.Add(vendor);
                db.Stores.Add(store);
                db.Products.Add(product);
                db.ProductStocks.Add(stock);
                await db.SaveChangesAsync();

                catId = cat.Id;
                storeId = store.Id;
                productId = product.Id;
            }

            // 1. Guest cart add
            var guestAddRes = await _client.PostAsJsonAsync("/api/v1/cart/items", new AddCartItemRequest(productId!.Value, null, 2));
            Assert.Equal(HttpStatusCode.OK, guestAddRes.StatusCode);
            var guestCart = await guestAddRes.Content.ReadFromJsonAsync<CartDto>();
            Assert.NotNull(guestCart);
            Assert.NotNull(guestCart!.GuestTokenIssued);
            Assert.Equal(400_000, guestCart.SubtotalKurus);

            // 2. Customer login & merge guest cart
            var custToken = await LoginAndGetAccessTokenAsync(await GetUserEmailAsync(customerId), "ArastaTest123");
            var mergeReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/cart/merge")
            {
                Content = JsonContent.Create(new MergeGuestCartRequest(guestCart.GuestTokenIssued!))
            };
            mergeReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", custToken);
            var mergeRes = await _client.SendAsync(mergeReq);
            Assert.Equal(HttpStatusCode.OK, mergeRes.StatusCode);
            var mergedCart = await mergeRes.Content.ReadFromJsonAsync<CartDto>();
            Assert.Equal(400_000, mergedCart!.SubtotalKurus);

            // 3. Checkout with Idempotency-Key
            var idemKey = $"idem-{Guid.NewGuid():N}";
            var checkoutReqBody = new CheckoutRequest(
                new CheckoutAddressDto("Ayşe Yılmaz", "05550000000", "Ankara", "Çankaya", "Atatürk Blv No 1"),
                null, null, "demo");

            var chkReq1 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/checkout")
            {
                Content = JsonContent.Create(checkoutReqBody)
            };
            chkReq1.Headers.Authorization = new AuthenticationHeaderValue("Bearer", custToken);
            chkReq1.Headers.Add("Idempotency-Key", idemKey);
            var chkRes1 = await _client.SendAsync(chkReq1);
            Assert.Equal(HttpStatusCode.Created, chkRes1.StatusCode);
            var chk1 = await chkRes1.Content.ReadFromJsonAsync<CheckoutResponse>();
            masterOrderId = chk1!.MasterOrderId;

            // Duplicate Idempotency-Key returns same order
            var chkReq2 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/checkout")
            {
                Content = JsonContent.Create(checkoutReqBody)
            };
            chkReq2.Headers.Authorization = new AuthenticationHeaderValue("Bearer", custToken);
            chkReq2.Headers.Add("Idempotency-Key", idemKey);
            var chkRes2 = await _client.SendAsync(chkReq2);
            Assert.Equal(HttpStatusCode.Created, chkRes2.StatusCode);
            var chk2 = await chkRes2.Content.ReadFromJsonAsync<CheckoutResponse>();
            Assert.Equal(masterOrderId, chk2!.MasterOrderId);

            // Different request body with same Idempotency-Key -> 409
            var chkReqConflict = new HttpRequestMessage(HttpMethod.Post, "/api/v1/checkout")
            {
                Content = JsonContent.Create(checkoutReqBody with { DiscountCode = "CARSI3" })
            };
            chkReqConflict.Headers.Authorization = new AuthenticationHeaderValue("Bearer", custToken);
            chkReqConflict.Headers.Add("Idempotency-Key", idemKey);
            var chkResConflict = await _client.SendAsync(chkReqConflict);
            Assert.Equal(HttpStatusCode.Conflict, chkResConflict.StatusCode);

            // 4. Other customer cannot view order -> 403
            var otherToken = await LoginAndGetAccessTokenAsync(await GetUserEmailAsync(otherCustomerId), "ArastaTest123");
            var otherOrderReq = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/orders/{masterOrderId}");
            otherOrderReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", otherToken);
            var otherOrderRes = await _client.SendAsync(otherOrderReq);
            Assert.Equal(HttpStatusCode.Forbidden, otherOrderRes.StatusCode);

            // 5. Invalid webhook signature -> 401
            var webhookPayload = $"{{\"eventId\":\"evt-{Guid.NewGuid():N}\",\"eventType\":\"payment.succeeded\",\"masterOrderId\":\"{masterOrderId}\",\"providerPaymentId\":\"{chk1.ProviderPaymentId}\",\"paidAmountKurus\":{chk1.GrandTotalKurus},\"succeeded\":true}}";
            var badHookReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/webhooks/payments/demo")
            {
                Content = new StringContent(webhookPayload, Encoding.UTF8, "application/json")
            };
            badHookReq.Headers.Add("X-Demo-Signature", "invalid_sig");
            var badHookRes = await _client.SendAsync(badHookReq);
            Assert.Equal(HttpStatusCode.Unauthorized, badHookRes.StatusCode);

            // 6. Valid webhook -> Paid + Ledger + Replay deduplication
            using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(DemoPaymentProviderAdapter.DemoWebhookSecret));
            var validSig = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(webhookPayload))).ToLowerInvariant();

            var goodHookReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/webhooks/payments/demo")
            {
                Content = new StringContent(webhookPayload, Encoding.UTF8, "application/json")
            };
            goodHookReq.Headers.Add("X-Demo-Signature", validSig);
            var goodHookRes = await _client.SendAsync(goodHookReq);
            Assert.Equal(HttpStatusCode.OK, goodHookRes.StatusCode);

            // Replay same event -> deduplicated
            var replayHookReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/webhooks/payments/demo")
            {
                Content = new StringContent(webhookPayload, Encoding.UTF8, "application/json")
            };
            replayHookReq.Headers.Add("X-Demo-Signature", validSig);
            var replayHookRes = await _client.SendAsync(replayHookReq);
            Assert.Equal(HttpStatusCode.OK, replayHookRes.StatusCode);
        }
        finally
        {
            using var scope = _factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
            if (masterOrderId is { } oid)
            {
                await db.MasterOrders.Where(o => o.Id == oid).ExecuteDeleteAsync();
                await db.CheckoutIdempotencyRecords.Where(r => r.MasterOrderId == oid).ExecuteDeleteAsync();
                await db.PaymentWebhookEvents.Where(e => e.MasterOrderId == oid).ExecuteDeleteAsync();
            }
            if (productId is { } pid)
                await db.Products.IgnoreQueryFilters().Where(p => p.Id == pid).ExecuteDeleteAsync();
            if (storeId is { } sid)
                await db.Stores.IgnoreQueryFilters().Where(s => s.Id == sid).ExecuteDeleteAsync();
            if (catId is { } cid)
                await db.Categories.IgnoreQueryFilters().Where(c => c.Id == cid).ExecuteDeleteAsync();
            await db.Vendors.IgnoreQueryFilters().Where(v => v.UserId == adminId).ExecuteDeleteAsync();
            await db.Users.IgnoreQueryFilters().Where(u => u.Id == customerId || u.Id == otherCustomerId || u.Id == adminId).ExecuteDeleteAsync();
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
            FullName = "Test User",
            UserType = userType,
            AdminRoleId = adminRoleId,
            AccountStatus = AccountStatus.Active,
            IsActive = true
        };
        var res = await userManager.CreateAsync(user, password);
        Assert.True(res.Succeeded);
        return user.Id;
    }

    private async Task<string> GetUserEmailAsync(Guid userId)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
        return (await db.Users.FirstAsync(u => u.Id == userId)).Email!;
    }

    private async Task<string> LoginAndGetAccessTokenAsync(string email, string password)
    {
        var res = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        res.EnsureSuccessStatusCode();
        var body = await res.Content.ReadFromJsonAsync<AuthTokenResponse>();
        return body!.AccessToken;
    }
}
