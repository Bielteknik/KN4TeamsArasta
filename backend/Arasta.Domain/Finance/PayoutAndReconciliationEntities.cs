using Arasta.Domain.Finance;

namespace Arasta.Domain.Finance;

public enum PayoutPeriodStatus
{
    Open = 0,
    Calculated = 1,
    Closed = 2
}

public enum VendorPayoutStatus
{
    Draft = 0,
    Calculated = 1,
    PendingApproval = 2,
    Approved = 3,
    Processing = 4,
    Paid = 5,
    Failed = 6,
    Cancelled = 7
}

public enum ReconciliationStatus
{
    Pending = 0,
    Matched = 1,
    DiscrepancyFound = 2,
    Resolved = 3
}

public sealed class PayoutPeriod
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public string PeriodCode { get; set; } = string.Empty;
    public DateTimeOffset StartDateUtc { get; set; }
    public DateTimeOffset EndDateUtc { get; set; }
    public PayoutPeriodStatus Status { get; set; } = PayoutPeriodStatus.Open;
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? ClosedAtUtc { get; set; }
    public Guid CreatedBy { get; init; }

    public ICollection<VendorPayout> Payouts { get; set; } = new List<VendorPayout>();
    public ICollection<FinanceReconciliation> Reconciliations { get; set; } = new List<FinanceReconciliation>();
}

public sealed class VendorPayout
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid VendorId { get; init; }
    public Guid PayoutPeriodId { get; init; }
    public long GrossSalesKurus { get; set; }
    public long CommissionKurus { get; set; }
    public long RefundAmountKurus { get; set; }
    public long AdjustmentAmountKurus { get; set; }
    public long NetPayableKurus { get; set; }
    public string Currency { get; set; } = "TRY";
    public VendorPayoutStatus Status { get; set; } = VendorPayoutStatus.Draft;
    public string? PaymentReference { get; set; }
    public string? OperatorNote { get; set; }
    public string? FailureReason { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? CalculatedAtUtc { get; set; }
    public DateTimeOffset? ApprovedAtUtc { get; set; }
    public Guid? ApprovedBy { get; set; }
    public DateTimeOffset? PaidAtUtc { get; set; }
    public Guid? PaidBy { get; set; }
    public uint RowVersion { get; set; }

    public PayoutPeriod PayoutPeriod { get; set; } = null!;
    public ICollection<VendorPayoutItem> Items { get; set; } = new List<VendorPayoutItem>();
}

public sealed class VendorPayoutItem
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid VendorPayoutId { get; init; }
    public Guid SubOrderId { get; init; }
    public Guid FinanceLedgerEntryId { get; init; }
    public long AmountKurus { get; init; }
    public FinanceLedgerTransactionType EntryType { get; init; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;

    public VendorPayout VendorPayout { get; set; } = null!;
}

public sealed class FinanceReconciliation
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public string ReconciliationCode { get; set; } = string.Empty;
    public Guid? PeriodId { get; set; }
    public ReconciliationStatus Status { get; set; } = ReconciliationStatus.Pending;
    public long ExpectedAmountKurus { get; set; }
    public long ActualAmountKurus { get; set; }
    public long DifferenceAmountKurus { get; set; }
    public string FindingsJson { get; set; } = "{}";
    public string? Notes { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public Guid CreatedBy { get; init; }
    public DateTimeOffset? CompletedAtUtc { get; set; }
    public uint RowVersion { get; set; }

    public PayoutPeriod? Period { get; set; }
}
