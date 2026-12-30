namespace Arasta.Application.Account;

public sealed record AccountPreferencesDto(
    bool OrderUpdates,
    bool EditorialNewsletter,
    bool WorkshopInvites,
    bool MessageAlerts,
    bool CampaignEmails,
    bool FollowedStoreAnnouncements,
    bool AllowArtisanDirectContact);

public sealed record CustomerProfileDto(
    Guid UserId,
    string FullName,
    string Email,
    string? Phone,
    bool EmailVerified,
    bool SmsEnabled,
    string City,
    string? BirthDate,
    string? AvatarUrl,
    string BioNote,
    string CraftInterestsJson,
    DateTimeOffset MemberSinceUtc,
    AccountPreferencesDto Preferences);

public sealed record UpdateCustomerProfileRequest(
    string FullName,
    string? Phone,
    string? City,
    string? BirthDate,
    string? AvatarUrl,
    string? BioNote,
    string? CraftInterestsJson);

public sealed record CustomerAddressDto(
    Guid Id,
    string Title,
    string RecipientName,
    string Phone,
    string City,
    string District,
    string Neighborhood,
    string AddressLine,
    string PostalCode,
    bool IsDefaultShipping,
    bool IsDefaultBilling,
    string AddressType,
    string? CompanyName,
    string? TaxOrIdNumber,
    string? TaxOffice,
    DateTimeOffset UpdatedAtUtc,
    uint RowVersion);

public sealed record UpsertCustomerAddressRequest(
    string Title,
    string RecipientName,
    string Phone,
    string City,
    string District,
    string Neighborhood,
    string AddressLine,
    string? PostalCode,
    bool IsDefaultShipping,
    bool IsDefaultBilling,
    string? AddressType,
    string? CompanyName,
    string? TaxOrIdNumber,
    string? TaxOffice,
    uint? RowVersion = null);

public sealed record CustomerFavoriteDto(
    Guid Id,
    Guid ProductId,
    string Title,
    string Slug,
    long PriceKurus,
    long? DiscountedPriceKurus,
    string? PrimaryImageUrl,
    bool IsAvailable,
    string AvailabilityNote,
    DateTimeOffset AddedAtUtc);

public sealed record MessageEntryDto(
    Guid Id,
    Guid SenderUserId,
    string SenderRole,
    string SenderName,
    string Body,
    bool IsRead,
    DateTimeOffset? ReadAtUtc,
    DateTimeOffset CreatedAtUtc);

public sealed record MessageThreadSummaryDto(
    Guid Id,
    Guid StoreId,
    string StoreName,
    string? OrderNumber,
    string? SubOrderNumber,
    string? ProductTitle,
    int UnreadCount,
    DateTimeOffset LastMessageAtUtc);

public sealed record MessageThreadDetailDto(
    Guid Id,
    Guid StoreId,
    string StoreName,
    string? OrderNumber,
    string? SubOrderNumber,
    string? ProductTitle,
    int UnreadCount,
    DateTimeOffset LastMessageAtUtc,
    IReadOnlyList<MessageEntryDto> Messages);

public sealed record StartMessageThreadRequest(
    Guid StoreId,
    string? OrderNumber,
    string? SubOrderNumber,
    string? ProductTitle,
    string InitialMessage);

public sealed record ReplyMessageRequest(string Body);

public sealed record UserNotificationDto(
    Guid Id,
    string Category,
    string CategoryLabel,
    string Title,
    string Message,
    string TargetKind,
    string TargetValue,
    string Priority,
    bool IsRead,
    DateTimeOffset? ReadAtUtc,
    string EmailDispatchStatus,
    DateTimeOffset CreatedAtUtc);
