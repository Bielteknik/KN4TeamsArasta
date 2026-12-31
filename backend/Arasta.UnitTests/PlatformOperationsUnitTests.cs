using Arasta.Domain.Admin;

namespace Arasta.UnitTests;

public sealed class PlatformOperationsUnitTests
{
    [Fact]
    public void CampaignCoupon_Computes_Percentage_Fixed_And_Caps_Accurately()
    {
        var pctCoupon = new CampaignCoupon
        {
            Code = "PCT20",
            DiscountType = CampaignDiscountType.Percentage,
            DiscountValue = 20,
            MinCartKurus = 10000,
            MaxDiscountKurus = 5000,
            IsActive = true
        };

        Assert.Equal(0, pctCoupon.ComputeDiscountKurus(9999));
        Assert.Equal(4000, pctCoupon.ComputeDiscountKurus(20000));
        Assert.Equal(5000, pctCoupon.ComputeDiscountKurus(40000)); // capped at MaxDiscountKurus

        var fixedCoupon = new CampaignCoupon
        {
            Code = "FIX30",
            DiscountType = CampaignDiscountType.FixedKurus,
            DiscountValue = 3000,
            MinCartKurus = 0,
            IsActive = true
        };

        Assert.Equal(2000, fixedCoupon.ComputeDiscountKurus(2000)); // never exceeds subtotal
        Assert.Equal(3000, fixedCoupon.ComputeDiscountKurus(10000));
    }
}
