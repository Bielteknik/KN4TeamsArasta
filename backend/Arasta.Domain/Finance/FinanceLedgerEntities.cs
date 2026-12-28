namespace Arasta.Domain.Finance;

public enum FinanceLedgerTransactionType
{
    OrderPayment = 0,
    PlatformCommission = 1,
    VendorPayable = 2,
    Refund = 3,
    CommissionReversal = 4
}

public enum FinanceLedgerDirection
{
    Credit = 0,
    Debit = 1
}

public sealed class FinanceLedgerEntry
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid MasterOrderId { get; init; }
    public Guid? SubOrderId { get; init; }
    public Guid? StoreId { get; init; }
    public FinanceLedgerTransactionType TransactionType { get; init; }
    public FinanceLedgerDirection Direction { get; init; }
    public long AmountKurus { get; init; }
    public string Currency { get; init; } = "TRY";
    public string ReferenceKey { get; init; } = string.Empty;
    public string CorrelationId { get; init; } = string.Empty;
    public string Description { get; init; } = string.Empty;
    public DateTimeOffset OccurredAtUtc { get; init; } = DateTimeOffset.UtcNow;

    private FinanceLedgerEntry() { }

    public static FinanceLedgerEntry Create(
        Guid masterOrderId,
        Guid? subOrderId,
        Guid? storeId,
        FinanceLedgerTransactionType transactionType,
        FinanceLedgerDirection direction,
        long amountKurus,
        string referenceKey,
        string correlationId,
        string description)
    {
        if (amountKurus < 0)
            throw new ArgumentOutOfRangeException(nameof(amountKurus), "Defter tutarı negatif olamaz.");
        if (string.IsNullOrWhiteSpace(referenceKey))
            throw new ArgumentException("ReferenceKey zorunludur.", nameof(referenceKey));

        return new FinanceLedgerEntry
        {
            Id = Guid.NewGuid(),
            MasterOrderId = masterOrderId,
            SubOrderId = subOrderId,
            StoreId = storeId,
            TransactionType = transactionType,
            Direction = direction,
            AmountKurus = amountKurus,
            Currency = "TRY",
            ReferenceKey = referenceKey.Trim(),
            CorrelationId = correlationId,
            Description = description.Trim(),
            OccurredAtUtc = DateTimeOffset.UtcNow
        };
    }
}
