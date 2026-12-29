using Arasta.Domain.Commerce;

namespace Arasta.Domain.Finance;

public static class VendorPayoutTransitions
{
    private static readonly IReadOnlyDictionary<VendorPayoutStatus, VendorPayoutStatus[]> Allowed =
        new Dictionary<VendorPayoutStatus, VendorPayoutStatus[]>
        {
            [VendorPayoutStatus.Draft] = [VendorPayoutStatus.Calculated, VendorPayoutStatus.Cancelled],
            [VendorPayoutStatus.Calculated] = [VendorPayoutStatus.PendingApproval, VendorPayoutStatus.Calculated, VendorPayoutStatus.Cancelled],
            [VendorPayoutStatus.PendingApproval] = [VendorPayoutStatus.Approved, VendorPayoutStatus.Calculated, VendorPayoutStatus.Cancelled],
            [VendorPayoutStatus.Approved] = [VendorPayoutStatus.Processing, VendorPayoutStatus.Paid, VendorPayoutStatus.Cancelled],
            [VendorPayoutStatus.Processing] = [VendorPayoutStatus.Paid, VendorPayoutStatus.Failed],
            [VendorPayoutStatus.Failed] = [VendorPayoutStatus.PendingApproval, VendorPayoutStatus.Processing, VendorPayoutStatus.Cancelled],
            [VendorPayoutStatus.Paid] = [],
            [VendorPayoutStatus.Cancelled] = []
        };

    public static bool CanTransition(VendorPayoutStatus from, VendorPayoutStatus to)
        => Allowed.TryGetValue(from, out var targets) && targets.Contains(to);
}

public sealed record PayoutSubOrderSnapshot(
    Guid SubOrderId,
    SubOrderStatus Status,
    long SubtotalKurus,
    long ShippingKurus,
    long DiscountKurus,
    long CommissionKurus,
    long VendorNetKurus,
    long RefundedKurus,
    long CommissionReversalKurus = 0);

public sealed record PayoutCalculationSummary(
    long GrossSalesKurus,
    long CommissionKurus,
    long RefundAmountKurus,
    long AdjustmentAmountKurus,
    long NetPayableKurus);

public static class PayoutCalculator
{
    public static bool IsSubOrderEligibleForPayout(SubOrderStatus status)
        => status is SubOrderStatus.Delivered or SubOrderStatus.ReturnRequested or SubOrderStatus.Returned;

    public static PayoutCalculationSummary Calculate(
        IEnumerable<PayoutSubOrderSnapshot> subOrders,
        long adjustmentAmountKurus = 0)
    {
        long gross = 0;
        long commission = 0;
        long refunds = 0;

        foreach (var sub in subOrders)
        {
            if (!IsSubOrderEligibleForPayout(sub.Status))
            {
                continue;
            }

            var subGross = Math.Max(0, sub.SubtotalKurus + sub.ShippingKurus - sub.DiscountKurus);
            var netCommission = Math.Max(0, sub.CommissionKurus - Math.Max(0, sub.CommissionReversalKurus));
            gross += subGross;
            commission += netCommission;
            refunds += Math.Max(0, sub.RefundedKurus);
        }

        var net = gross - commission - refunds + adjustmentAmountKurus;
        return new PayoutCalculationSummary(gross, commission, refunds, adjustmentAmountKurus, net);
    }
}
