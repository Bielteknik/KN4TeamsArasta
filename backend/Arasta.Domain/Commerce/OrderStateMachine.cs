namespace Arasta.Domain.Commerce;

public enum MasterPaymentStatus
{
    PendingPayment = 0,
    Paid = 1,
    Failed = 2,
    PartiallyRefunded = 3,
    Refunded = 4,
    Cancelled = 5
}

public enum SubOrderStatus
{
    PendingPayment = 0,
    Paid = 1,
    Preparing = 2,
    ReadyToShip = 3,
    Shipped = 4,
    Delivered = 5,
    Cancelled = 6,
    ReturnRequested = 7,
    Returned = 8,
    Refunded = 9
}

public enum OrderActorType
{
    Customer = 0,
    Vendor = 1,
    Admin = 2,
    System = 3
}

public enum AfterSalesType
{
    Cancel = 0,
    Return = 1
}

public enum AfterSalesStatus
{
    Requested = 0,
    Approved = 1,
    Rejected = 2,
    Refunded = 3,
    RefundFailed = 4
}

public static class SubOrderTransitions
{
    private static readonly IReadOnlyDictionary<SubOrderStatus, SubOrderStatus[]> Allowed =
        new Dictionary<SubOrderStatus, SubOrderStatus[]>
        {
            [SubOrderStatus.PendingPayment] = [SubOrderStatus.Paid, SubOrderStatus.Cancelled],
            [SubOrderStatus.Paid] = [SubOrderStatus.Preparing, SubOrderStatus.Cancelled, SubOrderStatus.Refunded],
            [SubOrderStatus.Preparing] = [SubOrderStatus.ReadyToShip, SubOrderStatus.Cancelled],
            [SubOrderStatus.ReadyToShip] = [SubOrderStatus.Shipped, SubOrderStatus.Cancelled],
            [SubOrderStatus.Shipped] = [SubOrderStatus.Delivered, SubOrderStatus.ReturnRequested],
            [SubOrderStatus.Delivered] = [SubOrderStatus.ReturnRequested],
            [SubOrderStatus.ReturnRequested] = [SubOrderStatus.Returned, SubOrderStatus.Delivered],
            [SubOrderStatus.Returned] = [SubOrderStatus.Refunded],
            [SubOrderStatus.Cancelled] = [SubOrderStatus.Refunded],
            [SubOrderStatus.Refunded] = []
        };

    public static bool CanTransition(SubOrderStatus from, SubOrderStatus to)
        => Allowed.TryGetValue(from, out var targets) && targets.Contains(to);

    public static bool CanTransition(SubOrderStatus from, SubOrderStatus to, OrderActorType actor)
    {
        if (!CanTransition(from, to))
            return false;

        return actor switch
        {
            OrderActorType.System => (from == SubOrderStatus.PendingPayment && to is SubOrderStatus.Paid or SubOrderStatus.Cancelled)
                                     || (from is SubOrderStatus.Returned or SubOrderStatus.Cancelled or SubOrderStatus.Paid && to == SubOrderStatus.Refunded),
            OrderActorType.Customer => (from is SubOrderStatus.PendingPayment or SubOrderStatus.Paid && to == SubOrderStatus.Cancelled)
                                       || (from == SubOrderStatus.Delivered && to == SubOrderStatus.ReturnRequested),
            OrderActorType.Vendor => (from == SubOrderStatus.Paid && to is SubOrderStatus.Preparing or SubOrderStatus.Cancelled)
                                     || (from == SubOrderStatus.Preparing && to is SubOrderStatus.ReadyToShip or SubOrderStatus.Cancelled)
                                     || (from == SubOrderStatus.ReadyToShip && to == SubOrderStatus.Shipped)
                                     || (from == SubOrderStatus.Shipped && to == SubOrderStatus.Delivered)
                                     || (from == SubOrderStatus.ReturnRequested && to is SubOrderStatus.Returned or SubOrderStatus.Delivered),
            OrderActorType.Admin => true,
            _ => false
        };
    }
}
