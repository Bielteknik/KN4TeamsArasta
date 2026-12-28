using System.Security.Cryptography;
using System.Text;
using Arasta.Domain.Commerce;
using Arasta.Infrastructure.Payments;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;

namespace Arasta.UnitTests;

public sealed class CommercePricingAndStateMachineTests
{
    private static readonly CartPricingConfig DefaultConfig = new(
        FreeShippingThresholdKurus: 350_000,
        StandardVendorShippingKurus: 14_500,
        HeavyItemThresholdKurus: 1_200_000,
        HeavyVendorShippingKurus: 29_000,
        CommissionRateBps: 1200,
        Coupons:
        [
            new PricingCouponRule("CARSI3", "percentage", 5, 100_000, null, true)
        ]);

    [Fact]
    public void AllocateProportionalKurus_DistributesSingleKurusRemainder_WithZeroDrift()
    {
        var allocated = CartPricingCalculator.AllocateProportionalKurus(100, [1, 1, 1]);
        Assert.Equal(3, allocated.Length);
        Assert.Equal(100, allocated.Sum());
        Assert.Equal([34L, 33L, 33L], allocated);
    }

    [Fact]
    public void AllocateProportionalKurus_HandlesZeroAndLargeAmounts_AndRejectsNegative()
    {
        Assert.Equal([0L, 0L], CartPricingCalculator.AllocateProportionalKurus(0, [500, 500]));

        long largeTotal = 10_000_000_003L;
        var largeAlloc = CartPricingCalculator.AllocateProportionalKurus(largeTotal, [3_000_000_000L, 7_000_000_000L]);
        Assert.Equal(largeTotal, largeAlloc.Sum());

        Assert.Throws<ArgumentOutOfRangeException>(() =>
            CartPricingCalculator.AllocateProportionalKurus(-1, [100]));
        Assert.Throws<ArgumentOutOfRangeException>(() =>
            CartPricingCalculator.AllocateProportionalKurus(100, [50, -10]));
    }

    [Fact]
    public void CalculateCartPricing_MultiVendor_WithCouponAndFreeShipping_IsExact()
    {
        var s1 = Guid.NewGuid();
        var s2 = Guid.NewGuid();
        var lines = new List<CartPricingLineInput>
        {
            new(Guid.NewGuid(), Guid.NewGuid(), null, s1, Guid.NewGuid(), "Atölye 1", "Ürün A", null, "SKU-1", 400_000, 1, 10, true, true, null),
            new(Guid.NewGuid(), Guid.NewGuid(), null, s2, Guid.NewGuid(), "Atölye 2", "Ürün B", null, "SKU-2", 100_000, 2, 5, true, true, null),
        };

        var result = CartPricingCalculator.Calculate(lines, "CARSI3", DefaultConfig);

        Assert.Equal("TRY", result.Currency);
        Assert.Equal("CARSI3", result.AppliedDiscountCode);
        Assert.Equal(600_000, result.SubtotalKurus);
        Assert.Equal(30_000, result.DiscountTotalKurus); // 5% of 600_000
        Assert.Equal(14_500, result.ShippingTotalKurus); // s1 >= 350k (free), s2 200k (14_500)
        Assert.Equal(600_000 - 30_000 + 14_500, result.GrandTotalKurus);
        Assert.Equal(result.DiscountTotalKurus, result.VendorGroups.Sum(g => g.DiscountKurus));
        Assert.False(result.HasIneligibleItems);
    }

    [Fact]
    public void CalculateCartPricing_IneligibleItem_FlagsWarningWithoutDroppingOtherVendors()
    {
        var s1 = Guid.NewGuid();
        var s2 = Guid.NewGuid();
        var lines = new List<CartPricingLineInput>
        {
            new(Guid.NewGuid(), Guid.NewGuid(), null, s1, Guid.NewGuid(), "Atölye 1", "Aktif Ürün", null, "SKU-1", 100_000, 1, 5, true, true, null),
            new(Guid.NewGuid(), Guid.NewGuid(), null, s2, Guid.NewGuid(), "Atölye 2", "Stoksuz Ürün", null, "SKU-2", 100_000, 3, 1, true, true, null),
        };

        var result = CartPricingCalculator.Calculate(lines, null, DefaultConfig);

        Assert.True(result.HasIneligibleItems);
        Assert.Equal(2, result.VendorGroups.Count);
        Assert.True(result.VendorGroups.First(g => g.StoreId == s1).IsEligibleForSale);
        Assert.False(result.VendorGroups.First(g => g.StoreId == s2).IsEligibleForSale);
    }

    [Fact]
    public void CalculateCartPricing_RejectsInvalidPriceOrQuantity()
    {
        var badLine = new CartPricingLineInput(
            Guid.NewGuid(), Guid.NewGuid(), null, Guid.NewGuid(), Guid.NewGuid(),
            "S", "P", null, "SKU", -100, 1, 5, true, true, null);

        Assert.Throws<InvalidOperationException>(() =>
            CartPricingCalculator.Calculate([badLine], null, DefaultConfig));
    }

    [Fact]
    public void SubOrderTransitions_EnforceActorPermissions()
    {
        Assert.True(SubOrderTransitions.CanTransition(SubOrderStatus.PendingPayment, SubOrderStatus.Paid, OrderActorType.System));
        Assert.False(SubOrderTransitions.CanTransition(SubOrderStatus.PendingPayment, SubOrderStatus.Paid, OrderActorType.Customer));
        Assert.True(SubOrderTransitions.CanTransition(SubOrderStatus.Paid, SubOrderStatus.Preparing, OrderActorType.Vendor));
        Assert.False(SubOrderTransitions.CanTransition(SubOrderStatus.Delivered, SubOrderStatus.Cancelled, OrderActorType.Customer));
        Assert.True(SubOrderTransitions.CanTransition(SubOrderStatus.Delivered, SubOrderStatus.ReturnRequested, OrderActorType.Customer));
        Assert.True(SubOrderTransitions.CanTransition(SubOrderStatus.Returned, SubOrderStatus.Refunded, OrderActorType.Admin));
    }

    [Fact]
    public async Task DemoPaymentAdapter_BlocksProductionEnvironment()
    {
        var prodEnv = new StubHostEnvironment { EnvironmentName = Environments.Production };
        var adapter = new DemoPaymentProviderAdapter(prodEnv);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            adapter.Initiate3dsPaymentAsync(new Arasta.Application.Payments.PaymentInitiationRequest(
                Guid.NewGuid(), "ARS-1", 10_000, "TRY", Guid.NewGuid(), "a@b.com", "http://localhost/cb", "corr-1")));
    }

    [Fact]
    public void PayTrWebhookSignature_ValidatesExactHmac()
    {
        var opts = Options.Create(new PaymentsOptions
        {
            PayTr = new PayTrOptions
            {
                MerchantId = "123456",
                MerchantKey = "test_merchant_key",
                MerchantSalt = "test_salt"
            }
        });
        var adapter = new PayTrPaymentProviderAdapter(opts);

        var oid = Guid.NewGuid().ToString();
        var data = $"{oid}test_saltsuccess15000";
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes("test_merchant_key"));
        var validHash = Convert.ToBase64String(hmac.ComputeHash(Encoding.UTF8.GetBytes(data)));

        var body = $"{{\"merchant_oid\":\"{oid}\",\"status\":\"success\",\"total_amount\":15000,\"hash\":\"{validHash}\"}}";
        Assert.True(adapter.VerifyWebhookSignature(new Dictionary<string, string>(), body));

        var tamperedBody = $"{{\"merchant_oid\":\"{oid}\",\"status\":\"success\",\"total_amount\":99999,\"hash\":\"{validHash}\"}}";
        Assert.False(adapter.VerifyWebhookSignature(new Dictionary<string, string>(), tamperedBody));

        // Official PayTR application/x-www-form-urlencoded format
        var formBody = $"merchant_oid={oid}&status=success&total_amount=15000&hash={Uri.EscapeDataString(validHash)}";
        Assert.True(adapter.VerifyWebhookSignature(new Dictionary<string, string>(), formBody));
        var parsedForm = adapter.ParseWebhookEvent(formBody);
        Assert.True(parsedForm.IsValid);
        Assert.True(parsedForm.IsPaymentSucceeded);
        Assert.Equal(15000, parsedForm.PaidAmountKurus);
    }

    [Fact]
    public async Task IyzicoAdapter_ValidatesOfficialV3Signature_AndRefusesUnconfiguredCalls()
    {
        var unconfigured = new IyzicoPaymentProviderAdapter(Options.Create(new PaymentsOptions()));
        var initFail = await unconfigured.Initiate3dsPaymentAsync(new Arasta.Application.Payments.PaymentInitiationRequest(
            Guid.NewGuid(), "ARS-1", 10_000, "TRY", Guid.NewGuid(), "a@b.com", "http://localhost/cb", "corr-1"));
        Assert.False(initFail.Succeeded);
        var verifyFail = await unconfigured.RetrievePaymentResultAsync("pay-1", Guid.NewGuid());
        Assert.False(verifyFail.Succeeded);

        var secret = "iyz_test_secret_key";
        var configured = new IyzicoPaymentProviderAdapter(Options.Create(new PaymentsOptions
        {
            Iyzico = new IyzicoOptions { ApiKey = "api", SecretKey = secret, WebhookSecret = secret }
        }));

        var convId = Guid.NewGuid().ToString();
        var payload = $"{secret}PAYMENT_API.SUCCESSpay_123{convId}SUCCESS";
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
        var validSig = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(payload))).ToLowerInvariant();

        var body = $"{{\"iyziReferenceCode\":\"ref-1\",\"iyziEventType\":\"PAYMENT_API.SUCCESS\",\"paymentId\":\"pay_123\",\"paymentConversationId\":\"{convId}\",\"status\":\"SUCCESS\",\"paidPriceKurus\":25000}}";
        var headers = new Dictionary<string, string> { ["X-Iyz-Signature-V3"] = validSig };
        Assert.True(configured.VerifyWebhookSignature(headers, body));
        Assert.False(configured.VerifyWebhookSignature(new Dictionary<string, string> { ["X-Iyz-Signature-V3"] = "bad_sig" }, body));
    }

    private sealed class StubHostEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = Environments.Development;
        public string ApplicationName { get; set; } = "Arasta.UnitTests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}
