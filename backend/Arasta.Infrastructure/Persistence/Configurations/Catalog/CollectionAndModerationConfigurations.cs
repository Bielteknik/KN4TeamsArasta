using Arasta.Domain.Catalog;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Arasta.Infrastructure.Persistence.Configurations.Catalog;

public sealed class CollectionConfiguration : IEntityTypeConfiguration<Collection>
{
    public void Configure(EntityTypeBuilder<Collection> builder)
    {
        builder.ToTable("catalog_collections");

        builder.HasKey(c => c.Id);
        builder.Property(c => c.Id).ValueGeneratedNever();

        builder.Property(c => c.Slug).HasMaxLength(160).IsRequired();
        builder.HasIndex(c => c.Slug).IsUnique();

        builder.Property(c => c.Title).HasMaxLength(200).IsRequired();
        builder.Property(c => c.Subtitle).HasMaxLength(300);
        builder.Property(c => c.CuratorNote).HasColumnType("text");
        builder.Property(c => c.CoverImageUrl).HasMaxLength(500);
        builder.Property(c => c.Season).HasMaxLength(80);

        builder.HasIndex(c => new { c.IsFeaturedHome, c.IsPublished, c.DisplayOrder });

        builder.HasOne(c => c.Store)
            .WithMany()
            .HasForeignKey(c => c.StoreId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasQueryFilter(c => c.DeletedAtUtc == null);
    }
}

public sealed class CollectionProductConfiguration : IEntityTypeConfiguration<CollectionProduct>
{
    public void Configure(EntityTypeBuilder<CollectionProduct> builder)
    {
        builder.ToTable("catalog_collection_products");

        builder.HasKey(cp => new { cp.CollectionId, cp.ProductId });
        builder.HasIndex(cp => new { cp.CollectionId, cp.SortOrder });

        builder.HasOne(cp => cp.Collection)
            .WithMany(c => c.CollectionProducts)
            .HasForeignKey(cp => cp.CollectionId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(cp => cp.Product)
            .WithMany()
            .HasForeignKey(cp => cp.ProductId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class ProductModerationRecordConfiguration : IEntityTypeConfiguration<ProductModerationRecord>
{
    public void Configure(EntityTypeBuilder<ProductModerationRecord> builder)
    {
        builder.ToTable("catalog_product_moderations");

        builder.HasKey(m => m.Id);
        builder.Property(m => m.Id).ValueGeneratedNever();
        builder.Property(m => m.PreviousStatus).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(m => m.NewStatus).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(m => m.Reason).HasMaxLength(500).IsRequired();
        builder.Property(m => m.ReviewerName).HasMaxLength(160).IsRequired();
        builder.Property(m => m.CorrelationId).HasMaxLength(80).IsRequired();

        builder.HasIndex(m => new { m.ProductId, m.OccurredAtUtc });
    }
}

public sealed class StoreModerationRecordConfiguration : IEntityTypeConfiguration<StoreModerationRecord>
{
    public void Configure(EntityTypeBuilder<StoreModerationRecord> builder)
    {
        builder.ToTable("catalog_store_moderations");

        builder.HasKey(m => m.Id);
        builder.Property(m => m.Id).ValueGeneratedNever();
        builder.Property(m => m.PreviousStatus).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(m => m.NewStatus).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(m => m.Reason).HasMaxLength(500).IsRequired();
        builder.Property(m => m.ReviewerName).HasMaxLength(160).IsRequired();
        builder.Property(m => m.CorrelationId).HasMaxLength(80).IsRequired();

        builder.HasIndex(m => new { m.StoreId, m.OccurredAtUtc });
    }
}
