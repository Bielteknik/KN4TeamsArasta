namespace Arasta.Domain.Commerce;

public enum SubOrderStatus
{
    PendingPayment,
    Confirmed,
    InProduction,
    QualityCheck,
    Shipped,
    Delivered,
    Cancelled,
    ReturnRequested,
    Returned
}

public static class SubOrderTransitions
{
    private static readonly IReadOnlyDictionary<SubOrderStatus, SubOrderStatus[]> Allowed =
        new Dictionary<SubOrderStatus, SubOrderStatus[]>
        {
            [SubOrderStatus.PendingPayment] = [SubOrderStatus.Confirmed, SubOrderStatus.Cancelled],
            [SubOrderStatus.Confirmed] = [SubOrderStatus.InProduction, SubOrderStatus.Cancelled],
            [SubOrderStatus.InProduction] = [SubOrderStatus.QualityCheck, SubOrderStatus.Cancelled],
            [SubOrderStatus.QualityCheck] = [SubOrderStatus.Shipped],
            [SubOrderStatus.Shipped] = [SubOrderStatus.Delivered, SubOrderStatus.ReturnRequested],
            [SubOrderStatus.Delivered] = [SubOrderStatus.ReturnRequested],
            [SubOrderStatus.ReturnRequested] = [SubOrderStatus.Returned, SubOrderStatus.Delivered],
            [SubOrderStatus.Cancelled] = [],
            [SubOrderStatus.Returned] = []
        };

    public static bool CanTransition(SubOrderStatus from, SubOrderStatus to)
        => Allowed.TryGetValue(from, out var targets) && targets.Contains(to);
}
