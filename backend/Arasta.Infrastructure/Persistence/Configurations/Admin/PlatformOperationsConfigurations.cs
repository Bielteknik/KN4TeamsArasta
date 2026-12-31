using Arasta.Domain.Admin;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Arasta.Infrastructure.Persistence.Configurations.Admin;

public sealed class CampaignCouponConfiguration : IEntityTypeConfiguration<CampaignCoupon>
{
    public void Configure(EntityTypeBuilder<CampaignCoupon> builder)
    {
        builder.ToTable("admin_campaign_coupons");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Code).HasMaxLength(64).IsRequired();
        builder.Property(x => x.Title).HasMaxLength(160).IsRequired();
        builder.Property(x => x.Description).HasMaxLength(500).IsRequired();
        builder.Property(x => x.DiscountType).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.ScopeType).HasConversion<string>().HasMaxLength(32).IsRequired();

        builder.HasIndex(x => x.Code).IsUnique();
        builder.HasIndex(x => x.IsActive);
    }
}

public sealed class SupportTicketConfiguration : IEntityTypeConfiguration<SupportTicket>
{
    public void Configure(EntityTypeBuilder<SupportTicket> builder)
    {
        builder.ToTable("admin_support_tickets");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.TicketNumber).HasMaxLength(40).IsRequired();
        builder.Property(x => x.CustomerEmail).HasMaxLength(200).IsRequired();
        builder.Property(x => x.CustomerName).HasMaxLength(160).IsRequired();
        builder.Property(x => x.Subject).HasMaxLength(200).IsRequired();
        builder.Property(x => x.Category).HasMaxLength(64).IsRequired();
        builder.Property(x => x.Priority).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.AssignedToName).HasMaxLength(160);

        builder.HasIndex(x => x.TicketNumber).IsUnique();
        builder.HasIndex(x => x.CustomerUserId);
        builder.HasIndex(x => new { x.Status, x.Priority });
    }
}

public sealed class SupportTicketMessageConfiguration : IEntityTypeConfiguration<SupportTicketMessage>
{
    public void Configure(EntityTypeBuilder<SupportTicketMessage> builder)
    {
        builder.ToTable("admin_support_ticket_messages");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.SenderRole).HasMaxLength(32).IsRequired();
        builder.Property(x => x.SenderName).HasMaxLength(160).IsRequired();
        builder.Property(x => x.Body).HasMaxLength(4000).IsRequired();

        builder.HasOne(x => x.Ticket)
            .WithMany(t => t.Messages)
            .HasForeignKey(x => x.TicketId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
