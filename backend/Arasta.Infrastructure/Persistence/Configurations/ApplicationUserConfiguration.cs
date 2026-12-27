using Arasta.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Arasta.Infrastructure.Persistence.Configurations;

public sealed class ApplicationUserConfiguration : IEntityTypeConfiguration<ApplicationUser>
{
    public void Configure(EntityTypeBuilder<ApplicationUser> builder)
    {
        builder.ToTable("identity_users", table =>
        {
            table.HasCheckConstraint("ck_users_sms_disabled", "sms_enabled = false");
        });

        builder.HasKey(u => u.Id);
        builder.Property(u => u.Id).ValueGeneratedNever();

        builder.Property(u => u.Email).HasMaxLength(255).IsRequired();
        builder.HasIndex(u => u.Email).IsUnique();

        builder.Property(u => u.FullName).HasMaxLength(160).IsRequired();
        builder.Property(u => u.PhoneNumber).HasColumnName("phone").HasMaxLength(32);
        builder.Property(u => u.UserType).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(u => u.AccountStatus).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(u => u.IsActive).IsRequired();
        builder.Property(u => u.SmsEnabled).HasColumnName("sms_enabled").IsRequired();
        builder.Property(u => u.AdminRoleId).HasMaxLength(40);
        builder.Property(u => u.Department).HasMaxLength(120);
        builder.Property(u => u.SuspensionReason).HasMaxLength(500);

        builder.Property(u => u.CreatedAtUtc).IsRequired();
        builder.Property(u => u.UpdatedAtUtc).IsRequired();

        // PostgreSQL xmin optimistic concurrency token
        builder.Property(u => u.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();

        builder.HasQueryFilter(u => u.DeletedAtUtc == null);
    }
}
