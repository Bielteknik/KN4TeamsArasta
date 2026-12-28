using Arasta.Domain.Commerce;
using Arasta.Domain.Finance;
using Arasta.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Infrastructure.Finance;

public sealed class FinanceLedgerService(ArastaDbContext dbContext)
{
    public async Task RecordOrderPaymentAsync(
        MasterOrder order,
        string correlationId,
        CancellationToken cancellationToken = default)
    {
        var paymentRef = $"order-payment:{order.Id:N}";
        if (await dbContext.FinanceLedgerEntries.AnyAsync(e => e.ReferenceKey == paymentRef, cancellationToken))
            return;

        dbContext.FinanceLedgerEntries.Add(FinanceLedgerEntry.Create(
            order.Id,
            null,
            null,
            FinanceLedgerTransactionType.OrderPayment,
            FinanceLedgerDirection.Credit,
            order.GrandTotalKurus,
            paymentRef,
            correlationId,
            $"Sipariş ödemesi tahsil edildi ({order.OrderNumber})"));

        foreach (var sub in order.SubOrders)
        {
            var commRef = $"commission:{sub.Id:N}";
            if (!await dbContext.FinanceLedgerEntries.AnyAsync(e => e.ReferenceKey == commRef, cancellationToken))
            {
                dbContext.FinanceLedgerEntries.Add(FinanceLedgerEntry.Create(
                    order.Id,
                    sub.Id,
                    sub.StoreId,
                    FinanceLedgerTransactionType.PlatformCommission,
                    FinanceLedgerDirection.Credit,
                    sub.CommissionKurus,
                    commRef,
                    correlationId,
                    $"Platform komisyonu ({sub.SubOrderNumber}, {sub.CommissionRateBps} bps)"));
            }

            var vendorRef = $"vendor-payable:{sub.Id:N}";
            if (!await dbContext.FinanceLedgerEntries.AnyAsync(e => e.ReferenceKey == vendorRef, cancellationToken))
            {
                dbContext.FinanceLedgerEntries.Add(FinanceLedgerEntry.Create(
                    order.Id,
                    sub.Id,
                    sub.StoreId,
                    FinanceLedgerTransactionType.VendorPayable,
                    FinanceLedgerDirection.Credit,
                    sub.VendorNetKurus + sub.ShippingKurus,
                    vendorRef,
                    correlationId,
                    $"Üretici hakediş alacağı ({sub.SubOrderNumber})"));
            }
        }
    }

    public async Task RecordRefundAsync(
        MasterOrder order,
        SubOrder subOrder,
        Guid afterSalesRequestId,
        long refundAmountKurus,
        long commissionReversalKurus,
        string correlationId,
        CancellationToken cancellationToken = default)
    {
        var refundRef = $"refund:{afterSalesRequestId:N}";
        if (!await dbContext.FinanceLedgerEntries.AnyAsync(e => e.ReferenceKey == refundRef, cancellationToken))
        {
            dbContext.FinanceLedgerEntries.Add(FinanceLedgerEntry.Create(
                order.Id,
                subOrder.Id,
                subOrder.StoreId,
                FinanceLedgerTransactionType.Refund,
                FinanceLedgerDirection.Debit,
                refundAmountKurus,
                refundRef,
                correlationId,
                $"Müşteri iadesi ({subOrder.SubOrderNumber})"));
        }

        if (commissionReversalKurus > 0)
        {
            var commRevRef = $"commission-reversal:{afterSalesRequestId:N}";
            if (!await dbContext.FinanceLedgerEntries.AnyAsync(e => e.ReferenceKey == commRevRef, cancellationToken))
            {
                dbContext.FinanceLedgerEntries.Add(FinanceLedgerEntry.Create(
                    order.Id,
                    subOrder.Id,
                    subOrder.StoreId,
                    FinanceLedgerTransactionType.CommissionReversal,
                    FinanceLedgerDirection.Debit,
                    commissionReversalKurus,
                    commRevRef,
                    correlationId,
                    $"İade komisyon geri alımı ({subOrder.SubOrderNumber})"));
            }
        }
    }
}
