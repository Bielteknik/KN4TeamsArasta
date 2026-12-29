using Arasta.Domain.Commerce;
using Arasta.Domain.Finance;

namespace Arasta.UnitTests;

public sealed class FinancePayoutUnitTests
{
    [Fact]
    public void PayoutCalculator_IncludesOnlyDeliveredOrders_AndRespectsCommissionSnapshotAndPartialRefund()
    {
        var snapshots = new[]
        {
            // Delivered order: Subtotal 100_000 kr + Shipping 14_500 kr - Discount 0 = 114_500 kr
            // Snapshot Commission = 12_000 kr, Partial Refund = 50_000 kr, Commission Reversal = 6_000 kr
            // Net Commission = 6_000 kr, Net Payable = 114_500 - 6_000 - 50_000 = 58_500 kr
            new PayoutSubOrderSnapshot(
                Guid.NewGuid(),
                SubOrderStatus.Delivered,
                SubtotalKurus: 100_000,
                ShippingKurus: 14_500,
                DiscountKurus: 0,
                CommissionKurus: 12_000,
                VendorNetKurus: 88_000,
                RefundedKurus: 50_000,
                CommissionReversalKurus: 6_000),

            // Cancelled order must be excluded completely
            new PayoutSubOrderSnapshot(
                Guid.NewGuid(),
                SubOrderStatus.Cancelled,
                SubtotalKurus: 200_000,
                ShippingKurus: 0,
                DiscountKurus: 0,
                CommissionKurus: 24_000,
                VendorNetKurus: 176_000,
                RefundedKurus: 0),

            // PendingPayment order must be excluded completely
            new PayoutSubOrderSnapshot(
                Guid.NewGuid(),
                SubOrderStatus.PendingPayment,
                SubtotalKurus: 150_000,
                ShippingKurus: 0,
                DiscountKurus: 0,
                CommissionKurus: 18_000,
                VendorNetKurus: 132_000,
                RefundedKurus: 0)
        };

        var result = PayoutCalculator.Calculate(snapshots, adjustmentAmountKurus: -500);

        Assert.Equal(114_500, result.GrossSalesKurus);
        Assert.Equal(6_000, result.CommissionKurus);
        Assert.Equal(50_000, result.RefundAmountKurus);
        Assert.Equal(-500, result.AdjustmentAmountKurus);
        Assert.Equal(58_000, result.NetPayableKurus);
    }

    [Fact]
    public void VendorPayoutTransitions_EnforcesLifecycleRules()
    {
        Assert.True(VendorPayoutTransitions.CanTransition(VendorPayoutStatus.Draft, VendorPayoutStatus.Calculated));
        Assert.True(VendorPayoutTransitions.CanTransition(VendorPayoutStatus.Calculated, VendorPayoutStatus.PendingApproval));
        Assert.True(VendorPayoutTransitions.CanTransition(VendorPayoutStatus.PendingApproval, VendorPayoutStatus.Approved));
        Assert.True(VendorPayoutTransitions.CanTransition(VendorPayoutStatus.Approved, VendorPayoutStatus.Paid));

        // Invalid jumps & terminal states
        Assert.False(VendorPayoutTransitions.CanTransition(VendorPayoutStatus.Draft, VendorPayoutStatus.Approved));
        Assert.False(VendorPayoutTransitions.CanTransition(VendorPayoutStatus.Draft, VendorPayoutStatus.Paid));
        Assert.False(VendorPayoutTransitions.CanTransition(VendorPayoutStatus.Paid, VendorPayoutStatus.Cancelled));
        Assert.False(VendorPayoutTransitions.CanTransition(VendorPayoutStatus.Cancelled, VendorPayoutStatus.Approved));
    }
}
