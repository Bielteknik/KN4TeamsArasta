using Arasta.Domain.Account;
using Arasta.Domain.Catalog;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Arasta.Infrastructure.Persistence.Configurations.Account;

public sealed class CustomerProfileRecordConfiguration : IEntityTypeConfiguration<CustomerProfileRecord>
{
    public void Configure(EntityTypeBuilder<CustomerProfileRecord> builder)
    {
        builder.ToTable("account_customer_profiles");

        builder.HasKey(p => p.UserId);
        builder.Property(p => p.UserId).ValueGeneratedNever();
        builder.Property(p => p.City).HasMaxLength(80).IsRequired();
        builder.Property(p => p.BirthDate).HasMaxLength(20);
        builder.Property(p => p.AvatarUrl).HasMaxLength(500);
        builder.Property(p => p.BioNote).HasMaxLength(500).IsRequired();
        builder.Property(p => p.CraftInterestsJson).HasColumnType("text").IsRequired();
    }
}

public sealed class CustomerAddressRecordConfiguration : IEntityTypeConfiguration<CustomerAddressRecord>
{
    public void Configure(EntityTypeBuilder<CustomerAddressRecord> builder)
    {
        builder.ToTable("account_customer_addresses");

        builder.HasKey(a => a.Id);
        builder.Property(a => a.Id).ValueGeneratedNever();

        builder.Property(a => a.Title).HasMaxLength(80).IsRequired();
        builder.Property(a => a.RecipientName).HasMaxLength(160).IsRequired();
        builder.Property(a => a.Phone).HasMaxLength(24).IsRequired();
        builder.Property(a => a.City).HasMaxLength(80).IsRequired();
        builder.Property(a => a.District).HasMaxLength(80).IsRequired();
        builder.Property(a => a.Neighborhood).HasMaxLength(120).IsRequired();
        builder.Property(a => a.AddressLine).HasMaxLength(400).IsRequired();
        builder.Property(a => a.PostalCode).HasMaxLength(20).IsRequired();
        builder.Property(a => a.AddressType).HasMaxLength(24).IsRequired();
        builder.Property(a => a.CompanyName).HasMaxLength(200);
        builder.Property(a => a.TaxOrIdNumber).HasMaxLength(40);
        builder.Property(a => a.TaxOffice).HasMaxLength(120);

        builder.HasIndex(a => new { a.UserId, a.UpdatedAtUtc });

        builder.Property(a => a.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}

public sealed class CustomerFavoriteConfiguration : IEntityTypeConfiguration<CustomerFavorite>
{
    public void Configure(EntityTypeBuilder<CustomerFavorite> builder)
    {
        builder.ToTable("account_customer_favorites");

        builder.HasKey(f => f.Id);
        builder.Property(f => f.Id).ValueGeneratedNever();

        builder.HasIndex(f => new { f.UserId, f.ProductId }).IsUnique();

        builder.HasOne<Product>()
            .WithMany()
            .HasForeignKey(f => f.ProductId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class MessageThreadConfiguration : IEntityTypeConfiguration<MessageThread>
{
    public void Configure(EntityTypeBuilder<MessageThread> builder)
    {
        builder.ToTable("account_message_threads");

        builder.HasKey(t => t.Id);
        builder.Property(t => t.Id).ValueGeneratedNever();

        builder.Property(t => t.OrderNumber).HasMaxLength(40);
        builder.Property(t => t.SubOrderNumber).HasMaxLength(40);
        builder.Property(t => t.ProductTitle).HasMaxLength(200);

        builder.HasIndex(t => new { t.CustomerUserId, t.LastMessageAtUtc });
        builder.HasIndex(t => new { t.VendorUserId, t.LastMessageAtUtc });
        builder.HasIndex(t => new { t.CustomerUserId, t.StoreId, t.OrderNumber });

        builder.HasOne<Store>()
            .WithMany()
            .HasForeignKey(t => t.StoreId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class MessageEntryConfiguration : IEntityTypeConfiguration<MessageEntry>
{
    public void Configure(EntityTypeBuilder<MessageEntry> builder)
    {
        builder.ToTable("account_message_entries");

        builder.HasKey(m => m.Id);
        builder.Property(m => m.Id).ValueGeneratedNever();

        builder.Property(m => m.SenderRole).HasMaxLength(20).IsRequired();
        builder.Property(m => m.SenderName).HasMaxLength(160).IsRequired();
        builder.Property(m => m.Body).HasMaxLength(2000).IsRequired();

        builder.HasIndex(m => new { m.ThreadId, m.CreatedAtUtc });

        builder.HasOne(m => m.Thread)
            .WithMany(t => t.Messages)
            .HasForeignKey(m => m.ThreadId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class UserNotificationConfiguration : IEntityTypeConfiguration<UserNotification>
{
    public void Configure(EntityTypeBuilder<UserNotification> builder)
    {
        builder.ToTable("account_user_notifications");

        builder.HasKey(n => n.Id);
        builder.Property(n => n.Id).ValueGeneratedNever();

        builder.Property(n => n.Category).HasMaxLength(32).IsRequired();
        builder.Property(n => n.CategoryLabel).HasMaxLength(60).IsRequired();
        builder.Property(n => n.Title).HasMaxLength(200).IsRequired();
        builder.Property(n => n.Message).HasMaxLength(600).IsRequired();
        builder.Property(n => n.TargetKind).HasMaxLength(32).IsRequired();
        builder.Property(n => n.TargetValue).HasMaxLength(120).IsRequired();
        builder.Property(n => n.Priority).HasMaxLength(16).IsRequired();
        builder.Property(n => n.EmailDispatchStatus).HasMaxLength(40).IsRequired();

        builder.HasIndex(n => new { n.UserId, n.IsRead, n.CreatedAtUtc });
    }
}
