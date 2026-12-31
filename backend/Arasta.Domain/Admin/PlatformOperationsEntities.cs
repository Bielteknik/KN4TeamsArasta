namespace Arasta.Domain.Admin;

public enum CampaignDiscountType
{
    Percentage = 0,
    FixedKurus = 1
}

public enum CampaignScopeType
{
    All = 0,
    Category = 1,
    Store = 2,
    Product = 3
}

public enum SupportTicketPriority
{
    Low = 0,
    Normal = 1,
    High = 2,
    Urgent = 3
}

public enum SupportTicketStatus
{
    Open = 0,
    InProgress = 1,
    WaitingCustomer = 2,
    Resolved = 3,
    Closed = 4
}

public sealed class CampaignCoupon
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public string Code { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public CampaignDiscountType DiscountType { get; set; } = CampaignDiscountType.Percentage;
    public long DiscountValue { get; set; }
    public long MinCartKurus { get; set; }
    public long? MaxDiscountKurus { get; set; }
    public int? UsageLimit { get; set; }
    public int UsedCount { get; set; }
    public CampaignScopeType ScopeType { get; set; } = CampaignScopeType.All;
    public Guid? ScopeTargetId { get; set; }
    public DateTimeOffset StartsAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? EndsAtUtc { get; set; }
    public bool IsActive { get; set; } = true;
    public Guid CreatedBy { get; init; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;

    public long ComputeDiscountKurus(long eligibleSubtotalKurus)
    {
        if (!IsActive || eligibleSubtotalKurus <= 0 || eligibleSubtotalKurus < MinCartKurus)
            return 0;

        long raw = DiscountType == CampaignDiscountType.Percentage
            ? (long)Math.Round(eligibleSubtotalKurus * (Math.Clamp(DiscountValue, 0, 100) / 100.0), MidpointRounding.AwayFromZero)
            : Math.Max(0, DiscountValue);

        if (MaxDiscountKurus.HasValue && MaxDiscountKurus.Value > 0)
            raw = Math.Min(raw, MaxDiscountKurus.Value);

        return Math.Min(eligibleSubtotalKurus, Math.Max(0, raw));
    }
}

public sealed class SupportTicket
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public string TicketNumber { get; init; } = string.Empty;
    public Guid CustomerUserId { get; init; }
    public string CustomerEmail { get; set; } = string.Empty;
    public string CustomerName { get; set; } = string.Empty;
    public Guid? SubOrderId { get; set; }
    public Guid? StoreId { get; set; }
    public string Subject { get; set; } = string.Empty;
    public string Category { get; set; } = "genel";
    public SupportTicketPriority Priority { get; set; } = SupportTicketPriority.Normal;
    public SupportTicketStatus Status { get; set; } = SupportTicketStatus.Open;
    public Guid? AssignedToUserId { get; set; }
    public string? AssignedToName { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? ResolvedAtUtc { get; set; }

    public ICollection<SupportTicketMessage> Messages { get; set; } = new List<SupportTicketMessage>();
}

public sealed class SupportTicketMessage
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid TicketId { get; init; }
    public Guid SenderUserId { get; init; }
    public string SenderRole { get; set; } = "customer";
    public string SenderName { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;

    public SupportTicket Ticket { get; set; } = null!;
}
