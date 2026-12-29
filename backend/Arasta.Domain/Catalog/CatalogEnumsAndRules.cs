namespace Arasta.Domain.Catalog;

public enum ModerationStatus
{
    Draft = 0,
    PendingReview = 1,
    Approved = 2,
    Published = 3,
    Rejected = 4,
    Suspended = 5,
    Archived = 6
}

public enum StoreOperatingStatus
{
    Open = 0,
    Vacation = 1,
    Closed = 2
}

public enum StockPolicy
{
    TrackInventory = 0,
    Unlimited = 1,
    MadeToOrder = 2
}

public enum ProductionType
{
    ReadyToShip = 0,
    MadeToOrder = 1,
    CustomMade = 2,
    BulkOrder = 3,
    PreOrder = 4,
    LimitedEdition = 5
}

public enum DeliverySpeed
{
    Fast = 0,
    Week = 1,
    Custom = 2
}

public static class ModerationTransitions
{
    private static readonly IReadOnlyDictionary<ModerationStatus, ModerationStatus[]> Allowed =
        new Dictionary<ModerationStatus, ModerationStatus[]>
        {
            [ModerationStatus.Draft] = [ModerationStatus.PendingReview, ModerationStatus.Archived],
            [ModerationStatus.PendingReview] = [ModerationStatus.Approved, ModerationStatus.Published, ModerationStatus.Rejected, ModerationStatus.Archived],
            [ModerationStatus.Approved] = [ModerationStatus.Published, ModerationStatus.PendingReview, ModerationStatus.Suspended, ModerationStatus.Archived],
            [ModerationStatus.Published] = [ModerationStatus.PendingReview, ModerationStatus.Suspended, ModerationStatus.Archived],
            [ModerationStatus.Rejected] = [ModerationStatus.Draft, ModerationStatus.PendingReview, ModerationStatus.Archived],
            [ModerationStatus.Suspended] = [ModerationStatus.Approved, ModerationStatus.Published, ModerationStatus.Archived],
            [ModerationStatus.Archived] = [ModerationStatus.Draft]
        };

    public static bool CanTransition(ModerationStatus from, ModerationStatus to)
        => Allowed.TryGetValue(from, out var targets) && targets.Contains(to);
}

public static class SlugHelper
{
    public static string Normalize(string input)
    {
        if (string.IsNullOrWhiteSpace(input)) return string.Empty;
        var lowered = input.Trim()
            .Replace('İ', 'i')
            .Replace('I', 'i')
            .ToLowerInvariant()
            .Replace('ğ', 'g')
            .Replace('ü', 'u')
            .Replace('ş', 's')
            .Replace('ı', 'i')
            .Replace('ö', 'o')
            .Replace('ç', 'c');

        var chars = lowered
            .Select(c => c is (>= 'a' and <= 'z') or (>= '0' and <= '9') ? c : '-')
            .ToArray();

        var collapsed = string.Join('-',
            new string(chars).Split('-', StringSplitOptions.RemoveEmptyEntries));
        return collapsed;
    }
}
