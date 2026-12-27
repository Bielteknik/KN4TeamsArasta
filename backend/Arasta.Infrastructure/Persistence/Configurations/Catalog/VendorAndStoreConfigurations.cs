using Arasta.Domain.Catalog;
using Arasta.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Arasta.Infrastructure.Persistence.Configurations.Catalog;

public sealed class VendorConfiguration : IEntityTypeConfiguration<Vendor>
{
    public void Configure(EntityTypeBuilder<Vendor> builder)
    {
        builder.ToTable("catalog_vendors");

        builder.HasKey(v => v.Id);
        builder.Property(v => v.Id).ValueGeneratedNever();

        builder.HasIndex(v => v.UserId).IsUnique();
        builder.Property(v => v.DisplayName).HasMaxLength(160).IsRequired();
        builder.Property(v => v.Bio).HasColumnType("text");
        builder.Property(v => v.ContactEmail).HasMaxLength(255).IsRequired();
        builder.Property(v => v.Phone).HasMaxLength(32);
        builder.Property(v => v.City).HasMaxLength(80).IsRequired();
        builder.Property(v => v.TaxNumberMasked).HasMaxLength(40);
        builder.Property(v => v.SuspensionReason).HasMaxLength(500);

        builder.HasOne<ApplicationUser>()
            .WithOne()
            .HasForeignKey<Vendor>(v => v.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasQueryFilter(v => v.DeletedAtUtc == null);
    }
}

public sealed class StoreConfiguration : IEntityTypeConfiguration<Store>
{
    public void Configure(EntityTypeBuilder<Store> builder)
    {
        builder.ToTable("catalog_stores");

        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id).ValueGeneratedNever();

        builder.Property(s => s.Slug).HasMaxLength(140).IsRequired();
        builder.HasIndex(s => s.Slug).IsUnique();

        builder.Property(s => s.Monogram).HasMaxLength(8).IsRequired();
        builder.Property(s => s.StoreName).HasMaxLength(160).IsRequired();
        builder.Property(s => s.ArtisanName).HasMaxLength(160).IsRequired();
        builder.Property(s => s.Title).HasMaxLength(160).IsRequired();
        builder.Property(s => s.City).HasMaxLength(80).IsRequired();
        builder.Property(s => s.Specialty).HasMaxLength(300).IsRequired();
        builder.Property(s => s.ShortDescription).HasMaxLength(500).IsRequired();
        builder.Property(s => s.Story).HasColumnType("text");
        builder.Property(s => s.Manifesto).HasColumnType("text");
        builder.Property(s => s.Quote).HasMaxLength(500);
        builder.Property(s => s.LogoUrl).HasMaxLength(500);
        builder.Property(s => s.CoverImageUrl).HasMaxLength(500);
        builder.Property(s => s.ContactEmail).HasMaxLength(255).IsRequired();
        builder.Property(s => s.InstagramHandle).HasMaxLength(120);
        builder.Property(s => s.WebsiteUrl).HasMaxLength(300);
        builder.Property(s => s.RejectionReason).HasMaxLength(500);

        builder.Property(s => s.OperatingStatus).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(s => s.ModerationStatus).HasConversion<string>().HasMaxLength(24).IsRequired();

        builder.HasIndex(s => new { s.ModerationStatus, s.IsPublished });
        builder.HasIndex(s => s.VendorId);

        builder.HasOne(s => s.Vendor)
            .WithMany(v => v.Stores)
            .HasForeignKey(s => s.VendorId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(s => s.PrimaryCategory)
            .WithMany()
            .HasForeignKey(s => s.PrimaryCategoryId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Property(s => s.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();

        builder.HasQueryFilter(s => s.DeletedAtUtc == null);
    }
}
