using Arasta.Domain.Commerce;
using Arasta.Domain.Finance;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Arasta.Infrastructure.Persistence.Configurations.Commerce;

public sealed class CartConfiguration : IEntityTypeConfiguration<Cart>
{
    public void Configure(EntityTypeBuilder<Cart> builder)
    {
        builder.ToTable("commerce_carts");

        builder.HasKey(c => c.Id);
        builder.Property(c => c.Id).ValueGeneratedNever();
        builder.Property(c => c.GuestTokenHash).HasMaxLength(128);
        builder.Property(c => c.DiscountCode).HasMaxLength(40);
        builder.Property(c => c.Currency).HasMaxLength(3).IsRequired();

        builder.HasIndex(c => c.CustomerUserId).IsUnique().HasFilter("\"CustomerUserId\" IS NOT NULL");
        builder.HasIndex(c => c.GuestTokenHash).IsUnique().HasFilter("\"GuestTokenHash\" IS NOT NULL");

        builder.Property(c => c.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}

public sealed class CartItemConfiguration : IEntityTypeConfiguration<CartItem>
{
    public void Configure(EntityTypeBuilder<CartItem> builder)
    {
        builder.ToTable("commerce_cart_items", table =>
        {
            table.HasCheckConstraint("ck_cart_item_qty_positive", "\"Quantity\" > 0");
        });

        builder.HasKey(i => i.Id);
        builder.Property(i => i.Id).ValueGeneratedNever();
        builder.Property(i => i.CustomNote).HasMaxLength(500);
        builder.Property(i => i.CustomOrderDetailsJson).HasColumnType("text");

        builder.HasIndex(i => new { i.CartId, i.ProductId, i.VariantId }).IsUnique();

        builder.HasOne(i => i.Cart)
            .WithMany(c => c.Items)
            .HasForeignKey(i => i.CartId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class CheckoutIdempotencyRecordConfiguration : IEntityTypeConfiguration<CheckoutIdempotencyRecord>
{
    public void Configure(EntityTypeBuilder<CheckoutIdempotencyRecord> builder)
    {
        builder.ToTable("commerce_idempotency_records");

        builder.HasKey(r => r.Id);
        builder.Property(r => r.Id).ValueGeneratedNever();
        builder.Property(r => r.IdempotencyKey).HasMaxLength(128).IsRequired();
        builder.Property(r => r.RequestHash).HasMaxLength(128).IsRequired();
        builder.Property(r => r.ResponseBodyJson).HasColumnType("text").IsRequired();

        builder.HasIndex(r => new { r.UserId, r.IdempotencyKey }).IsUnique();
    }
}

public sealed class MasterOrderConfiguration : IEntityTypeConfiguration<MasterOrder>
{
    public void Configure(EntityTypeBuilder<MasterOrder> builder)
    {
        builder.ToTable("commerce_master_orders", table =>
        {
            table.HasCheckConstraint("ck_master_order_grand_total_non_negative", "\"GrandTotalKurus\" >= 0");
        });

        builder.HasKey(o => o.Id);
        builder.Property(o => o.Id).ValueGeneratedNever();
        builder.Property(o => o.OrderNumber).HasMaxLength(40).IsRequired();
        builder.HasIndex(o => o.OrderNumber).IsUnique();
        builder.HasIndex(o => new { o.CustomerUserId, o.CreatedAtUtc });

        builder.Property(o => o.ShippingAddressJson).HasColumnType("text").IsRequired();
        builder.Property(o => o.BillingAddressJson).HasColumnType("text").IsRequired();
        builder.Property(o => o.DiscountCode).HasMaxLength(40);
        builder.Property(o => o.Currency).HasMaxLength(3).IsRequired();
        builder.Property(o => o.PaymentStatus).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(o => o.PaymentProvider).HasMaxLength(32).IsRequired();

        builder.Property(o => o.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}

public sealed class SubOrderConfiguration : IEntityTypeConfiguration<SubOrder>
{
    public void Configure(EntityTypeBuilder<SubOrder> builder)
    {
        builder.ToTable("commerce_sub_orders", table =>
        {
            table.HasCheckConstraint("ck_sub_order_commission_bps", "\"CommissionRateBps\" >= 0 AND \"CommissionRateBps\" <= 10000");
            table.HasCheckConstraint("ck_sub_order_refunded_non_negative", "\"RefundedKurus\" >= 0");
        });

        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id).ValueGeneratedNever();
        builder.Property(s => s.SubOrderNumber).HasMaxLength(48).IsRequired();
        builder.HasIndex(s => s.SubOrderNumber).IsUnique();
        builder.HasIndex(s => new { s.StoreId, s.Status, s.CreatedAtUtc });
        builder.HasIndex(s => s.MasterOrderId);

        builder.Property(s => s.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(s => s.TrackingCode).HasMaxLength(80);
        builder.Property(s => s.CarrierName).HasMaxLength(80);

        builder.HasOne(s => s.MasterOrder)
            .WithMany(m => m.SubOrders)
            .HasForeignKey(s => s.MasterOrderId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Property(s => s.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}

public sealed class OrderItemConfiguration : IEntityTypeConfiguration<OrderItem>
{
    public void Configure(EntityTypeBuilder<OrderItem> builder)
    {
        builder.ToTable("commerce_order_items", table =>
        {
            table.HasCheckConstraint("ck_order_item_qty_positive", "\"Quantity\" > 0");
            table.HasCheckConstraint("ck_order_item_refunded_qty_valid", "\"RefundedQuantity\" >= 0 AND \"RefundedQuantity\" <= \"Quantity\"");
        });

        builder.HasKey(i => i.Id);
        builder.Property(i => i.Id).ValueGeneratedNever();
        builder.Property(i => i.ProductTitle).HasMaxLength(200).IsRequired();
        builder.Property(i => i.VariantName).HasMaxLength(160);
        builder.Property(i => i.Sku).HasMaxLength(80).IsRequired();
        builder.Property(i => i.CustomNote).HasMaxLength(500);

        builder.HasOne(i => i.SubOrder)
            .WithMany(s => s.Items)
            .HasForeignKey(i => i.SubOrderId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class PaymentTransactionConfiguration : IEntityTypeConfiguration<PaymentTransaction>
{
    public void Configure(EntityTypeBuilder<PaymentTransaction> builder)
    {
        builder.ToTable("commerce_payment_transactions");

        builder.HasKey(p => p.Id);
        builder.Property(p => p.Id).ValueGeneratedNever();
        builder.Property(p => p.Provider).HasMaxLength(32).IsRequired();
        builder.Property(p => p.ProviderPaymentId).HasMaxLength(128).IsRequired();
        builder.Property(p => p.Currency).HasMaxLength(3).IsRequired();
        builder.Property(p => p.Status).HasMaxLength(32).IsRequired();
        builder.Property(p => p.ThreeDsRedirectUrl).HasMaxLength(1000);
        builder.Property(p => p.FailureReason).HasMaxLength(500);
        builder.Property(p => p.RawProviderReference).HasMaxLength(500);

        builder.HasIndex(p => new { p.Provider, p.ProviderPaymentId });
        builder.HasIndex(p => p.MasterOrderId);

        builder.HasOne(p => p.MasterOrder)
            .WithMany(m => m.PaymentTransactions)
            .HasForeignKey(p => p.MasterOrderId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class PaymentWebhookEventConfiguration : IEntityTypeConfiguration<PaymentWebhookEvent>
{
    public void Configure(EntityTypeBuilder<PaymentWebhookEvent> builder)
    {
        builder.ToTable("commerce_payment_webhook_events");

        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id).ValueGeneratedNever();
        builder.Property(e => e.Provider).HasMaxLength(32).IsRequired();
        builder.Property(e => e.ExternalEventId).HasMaxLength(160).IsRequired();
        builder.Property(e => e.EventType).HasMaxLength(80).IsRequired();
        builder.Property(e => e.PayloadHash).HasMaxLength(128).IsRequired();
        builder.Property(e => e.ProcessedStatus).HasMaxLength(32).IsRequired();

        builder.HasIndex(e => new { e.Provider, e.ExternalEventId }).IsUnique();
    }
}

public sealed class AfterSalesRequestConfiguration : IEntityTypeConfiguration<AfterSalesRequest>
{
    public void Configure(EntityTypeBuilder<AfterSalesRequest> builder)
    {
        builder.ToTable("commerce_after_sales_requests", table =>
        {
            table.HasCheckConstraint("ck_after_sales_qty_positive", "\"RequestedQuantity\" > 0");
            table.HasCheckConstraint("ck_after_sales_refund_non_negative", "\"RequestedRefundKurus\" >= 0 AND \"ApprovedRefundKurus\" >= 0");
        });

        builder.HasKey(r => r.Id);
        builder.Property(r => r.Id).ValueGeneratedNever();
        builder.Property(r => r.Type).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(r => r.Status).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(r => r.Reason).HasMaxLength(500).IsRequired();
        builder.Property(r => r.ResolutionNote).HasMaxLength(500);

        builder.HasIndex(r => new { r.SubOrderId, r.Status });
        builder.HasIndex(r => r.CustomerUserId);

        builder.HasOne(r => r.SubOrder)
            .WithMany(s => s.AfterSalesRequests)
            .HasForeignKey(r => r.SubOrderId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Property(r => r.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}

public sealed class FinanceLedgerEntryConfiguration : IEntityTypeConfiguration<FinanceLedgerEntry>
{
    public void Configure(EntityTypeBuilder<FinanceLedgerEntry> builder)
    {
        builder.ToTable("finance_ledger_transactions", table =>
        {
            table.HasCheckConstraint("ck_finance_ledger_amount_non_negative", "\"AmountKurus\" >= 0");
        });

        builder.HasKey(l => l.Id);
        builder.Property(l => l.Id).ValueGeneratedNever();
        builder.Property(l => l.TransactionType).HasConversion<string>().HasMaxLength(40).IsRequired();
        builder.Property(l => l.Direction).HasConversion<string>().HasMaxLength(16).IsRequired();
        builder.Property(l => l.Currency).HasMaxLength(3).IsRequired();
        builder.Property(l => l.ReferenceKey).HasMaxLength(160).IsRequired();
        builder.Property(l => l.CorrelationId).HasMaxLength(80).IsRequired();
        builder.Property(l => l.Description).HasMaxLength(400).IsRequired();

        builder.HasIndex(l => l.ReferenceKey).IsUnique();
        builder.HasIndex(l => new { l.MasterOrderId, l.OccurredAtUtc });
        builder.HasIndex(l => new { l.StoreId, l.OccurredAtUtc });
    }
}
