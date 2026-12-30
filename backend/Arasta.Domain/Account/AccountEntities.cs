namespace Arasta.Domain.Account;

public sealed class CustomerProfileRecord
{
    public Guid UserId { get; init; }
    public string City { get; set; } = string.Empty;
    public string? BirthDate { get; set; }
    public string? AvatarUrl { get; set; }
    public string BioNote { get; set; } = string.Empty;
    public string CraftInterestsJson { get; set; } = "[]";
    public bool OrderUpdates { get; set; } = true;
    public bool EditorialNewsletter { get; set; } = true;
    public bool WorkshopInvites { get; set; } = true;
    public bool MessageAlerts { get; set; } = true;
    public bool CampaignEmails { get; set; }
    public bool FollowedStoreAnnouncements { get; set; } = true;
    public bool AllowArtisanDirectContact { get; set; } = true;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class CustomerAddressRecord
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid UserId { get; init; }
    public string Title { get; set; } = string.Empty;
    public string RecipientName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public string Neighborhood { get; set; } = string.Empty;
    public string AddressLine { get; set; } = string.Empty;
    public string PostalCode { get; set; } = string.Empty;
    public bool IsDefaultShipping { get; set; }
    public bool IsDefaultBilling { get; set; }
    public string AddressType { get; set; } = "individual";
    public string? CompanyName { get; set; }
    public string? TaxOrIdNumber { get; set; }
    public string? TaxOffice { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public uint RowVersion { get; set; }
}

public sealed class CustomerFavorite
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid UserId { get; init; }
    public Guid ProductId { get; init; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
}

public sealed class MessageThread
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid CustomerUserId { get; init; }
    public Guid VendorUserId { get; init; }
    public Guid StoreId { get; init; }
    public string? OrderNumber { get; set; }
    public string? SubOrderNumber { get; set; }
    public string? ProductTitle { get; set; }
    public int CustomerUnreadCount { get; set; }
    public int VendorUnreadCount { get; set; }
    public DateTimeOffset LastMessageAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;

    public ICollection<MessageEntry> Messages { get; set; } = new List<MessageEntry>();
}

public sealed class MessageEntry
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid ThreadId { get; init; }
    public Guid SenderUserId { get; init; }
    public string SenderRole { get; set; } = "customer";
    public string SenderName { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public bool IsRead { get; set; }
    public DateTimeOffset? ReadAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;

    public MessageThread Thread { get; set; } = null!;
}

public sealed class UserNotification
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid UserId { get; init; }
    public string Category { get; set; } = "sistem";
    public string CategoryLabel { get; set; } = "Sistem Bildirimi";
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string TargetKind { get; set; } = "account";
    public string TargetValue { get; set; } = "ozet";
    public string Priority { get; set; } = "normal";
    public bool IsRead { get; set; }
    public DateTimeOffset? ReadAtUtc { get; set; }
    public string EmailDispatchStatus { get; set; } = "in_app_only";
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
}
