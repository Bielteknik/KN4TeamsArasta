using Arasta.Domain.Catalog;
using Arasta.Domain.Commerce;
using Arasta.Domain.Finance;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Arasta.Infrastructure.Persistence.Configurations.Finance;

public sealed class PayoutPeriodConfiguration : IEntityTypeConfiguration<PayoutPeriod>
{
    public void Configure(EntityTypeBuilder<PayoutPeriod> builder)
    {
        builder.ToTable("finance_payout_periods", table =>
        {
            table.HasCheckConstraint("ck_finance_payout_period_dates", "\"EndDateUtc\" >= \"StartDateUtc\"");
        });

        builder.HasKey(p => p.Id);
        builder.Property(p => p.Id).ValueGeneratedNever();

        builder.Property(p => p.PeriodCode).HasMaxLength(40).IsRequired();
        builder.HasIndex(p => p.PeriodCode).IsUnique();
        builder.Property(p => p.Status).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.HasIndex(p => new { p.Status, p.StartDateUtc });
    }
}

public sealed class VendorPayoutConfiguration : IEntityTypeConfiguration<VendorPayout>
{
    public void Configure(EntityTypeBuilder<VendorPayout> builder)
    {
        builder.ToTable("finance_vendor_payouts", table =>
        {
            table.HasCheckConstraint("ck_finance_vendor_payout_amounts_non_negative",
                "\"GrossSalesKurus\" >= 0 AND \"CommissionKurus\" >= 0 AND \"RefundAmountKurus\" >= 0");
        });

        builder.HasKey(p => p.Id);
        builder.Property(p => p.Id).ValueGeneratedNever();

        builder.Property(p => p.Currency).HasMaxLength(3).IsRequired();
        builder.Property(p => p.Status).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(p => p.PaymentReference).HasMaxLength(160);
        builder.Property(p => p.OperatorNote).HasMaxLength(500);
        builder.Property(p => p.FailureReason).HasMaxLength(500);

        builder.HasIndex(p => new { p.VendorId, p.PayoutPeriodId }).IsUnique();
        builder.HasIndex(p => new { p.Status, p.CreatedAtUtc });

        builder.HasOne<Vendor>()
            .WithMany()
            .HasForeignKey(p => p.VendorId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(p => p.PayoutPeriod)
            .WithMany(pp => pp.Payouts)
            .HasForeignKey(p => p.PayoutPeriodId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Property(p => p.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}

public sealed class VendorPayoutItemConfiguration : IEntityTypeConfiguration<VendorPayoutItem>
{
    public void Configure(EntityTypeBuilder<VendorPayoutItem> builder)
    {
        builder.ToTable("finance_vendor_payout_items");

        builder.HasKey(i => i.Id);
        builder.Property(i => i.Id).ValueGeneratedNever();

        builder.Property(i => i.EntryType).HasConversion<string>().HasMaxLength(40).IsRequired();

        // DB-level guarantee: a ledger entry can never be claimed by more than one payout.
        builder.HasIndex(i => i.FinanceLedgerEntryId).IsUnique();
        builder.HasIndex(i => new { i.VendorPayoutId, i.SubOrderId });

        builder.HasOne(i => i.VendorPayout)
            .WithMany(p => p.Items)
            .HasForeignKey(i => i.VendorPayoutId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<SubOrder>()
            .WithMany()
            .HasForeignKey(i => i.SubOrderId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<FinanceLedgerEntry>()
            .WithMany()
            .HasForeignKey(i => i.FinanceLedgerEntryId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class FinanceReconciliationConfiguration : IEntityTypeConfiguration<FinanceReconciliation>
{
    public void Configure(EntityTypeBuilder<FinanceReconciliation> builder)
    {
        builder.ToTable("finance_reconciliations");

        builder.HasKey(r => r.Id);
        builder.Property(r => r.Id).ValueGeneratedNever();

        builder.Property(r => r.ReconciliationCode).HasMaxLength(40).IsRequired();
        builder.HasIndex(r => r.ReconciliationCode).IsUnique();

        builder.Property(r => r.Status).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(r => r.FindingsJson).HasColumnType("text").IsRequired();
        builder.Property(r => r.Notes).HasMaxLength(500);

        builder.HasIndex(r => new { r.Status, r.CreatedAtUtc });

        builder.HasOne(r => r.Period)
            .WithMany(p => p.Reconciliations)
            .HasForeignKey(r => r.PeriodId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Property(r => r.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}
