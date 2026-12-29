using Arasta.Domain.Finance;

namespace Arasta.Application.Finance;

public sealed record FinanceOverviewDto(
    long TotalOrderPaymentsKurus,
    long TotalPlatformCommissionKurus,
    long TotalVendorPayableKurus,
    long TotalRefundsKurus,
    long TotalCommissionReversalsKurus,
    int PendingApprovalPayoutsCount,
    long PendingApprovalNetKurus,
    long PaidPayoutsNetKurus,
    int UnresolvedDiscrepanciesCount);

public sealed record PayoutPeriodDto(
    Guid Id,
    string PeriodCode,
    DateTimeOffset StartDateUtc,
    DateTimeOffset EndDateUtc,
    string Status,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset? ClosedAtUtc);

public sealed record VendorPayoutItemDto(
    Guid Id,
    Guid SubOrderId,
    Guid FinanceLedgerEntryId,
    long AmountKurus,
    string EntryType,
    DateTimeOffset CreatedAtUtc);

public sealed record VendorPayoutSummaryDto(
    Guid Id,
    Guid VendorId,
    Guid PayoutPeriodId,
    long GrossSalesKurus,
    long CommissionKurus,
    long RefundAmountKurus,
    long AdjustmentAmountKurus,
    long NetPayableKurus,
    string Currency,
    string Status,
    string? PaymentReference,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset? CalculatedAtUtc,
    DateTimeOffset? ApprovedAtUtc,
    DateTimeOffset? PaidAtUtc);

public sealed record VendorPayoutDetailDto(
    Guid Id,
    Guid VendorId,
    Guid PayoutPeriodId,
    long GrossSalesKurus,
    long CommissionKurus,
    long RefundAmountKurus,
    long AdjustmentAmountKurus,
    long NetPayableKurus,
    string Currency,
    string Status,
    string? PaymentReference,
    string? OperatorNote,
    string? FailureReason,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset? CalculatedAtUtc,
    DateTimeOffset? ApprovedAtUtc,
    Guid? ApprovedBy,
    DateTimeOffset? PaidAtUtc,
    Guid? PaidBy,
    uint RowVersion,
    IReadOnlyList<VendorPayoutItemDto> Items);

public sealed record FinanceReconciliationDto(
    Guid Id,
    string ReconciliationCode,
    Guid? PeriodId,
    string Status,
    long ExpectedAmountKurus,
    long ActualAmountKurus,
    long DifferenceAmountKurus,
    string FindingsJson,
    string? Notes,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset? CompletedAtUtc,
    uint RowVersion);

public sealed record CreatePayoutPeriodRequest(
    string PeriodCode,
    DateTimeOffset StartDateUtc,
    DateTimeOffset EndDateUtc);

public sealed record CreateVendorPayoutRequest(
    Guid VendorId,
    Guid PayoutPeriodId,
    long AdjustmentAmountKurus = 0,
    string? OperatorNote = null);

public sealed record CalculateVendorPayoutRequest(
    long AdjustmentAmountKurus = 0,
    string? OperatorNote = null,
    uint? RowVersion = null);

public sealed record ApproveVendorPayoutRequest(
    string? Reason = null,
    uint? RowVersion = null);

public sealed record MarkPayoutPaidRequest(
    string PaymentReference,
    string? OperatorNote = null,
    uint? RowVersion = null);

public sealed record RunReconciliationRequest(
    string ReconciliationCode,
    Guid? PeriodId = null,
    string? Notes = null);
