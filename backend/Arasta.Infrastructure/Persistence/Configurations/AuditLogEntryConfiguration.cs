using Arasta.Domain.Audit;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Arasta.Infrastructure.Persistence.Configurations;

public sealed class AuditLogEntryConfiguration : IEntityTypeConfiguration<AuditLogEntry>
{
    public void Configure(EntityTypeBuilder<AuditLogEntry> builder)
    {
        builder.ToTable("audit_logs");

        builder.HasKey(a => a.Id);
        builder.Property(a => a.Id).ValueGeneratedNever();

        builder.Property(a => a.Actor).HasMaxLength(160).IsRequired();
        builder.Property(a => a.ActorRoleId).HasMaxLength(40);
        builder.Property(a => a.Action).HasMaxLength(64).IsRequired();
        builder.Property(a => a.Module).HasMaxLength(64).IsRequired();
        builder.Property(a => a.Entity).HasMaxLength(64).IsRequired();
        builder.Property(a => a.EntityId).HasMaxLength(128);
        builder.Property(a => a.Reason).HasMaxLength(1000);
        builder.Property(a => a.BeforeSnapshot).HasColumnType("text");
        builder.Property(a => a.AfterSnapshot).HasColumnType("text");
        builder.Property(a => a.CorrelationId).HasMaxLength(80).IsRequired();
        builder.Property(a => a.TimestampUtc).IsRequired();
        builder.Property(a => a.Result).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(a => a.Severity).HasConversion<string>().HasMaxLength(24).IsRequired();

        builder.HasIndex(a => a.TimestampUtc);
        builder.HasIndex(a => new { a.Module, a.TimestampUtc });
        builder.HasIndex(a => a.ActorUserId);
        builder.HasIndex(a => a.CorrelationId);
    }
}
