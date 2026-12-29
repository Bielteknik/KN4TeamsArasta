using Arasta.Domain.Catalog;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Arasta.Infrastructure.Persistence.Configurations.Catalog;

public sealed class ProductConfiguration : IEntityTypeConfiguration<Product>
{
    public void Configure(EntityTypeBuilder<Product> builder)
    {
        builder.ToTable("catalog_products", table =>
        {
            table.HasCheckConstraint("ck_products_price_positive", "\"PriceKurus\" > 0");
            table.HasCheckConstraint("ck_products_discount_non_negative", "\"DiscountedPriceKurus\" IS NULL OR \"DiscountedPriceKurus\" >= 0");
        });

        builder.HasKey(p => p.Id);
        builder.Property(p => p.Id).ValueGeneratedNever();

        builder.Property(p => p.Slug).HasMaxLength(200).IsRequired();
        builder.HasIndex(p => p.Slug).IsUnique();

        builder.Property(p => p.Title).HasMaxLength(200).IsRequired();
        builder.Property(p => p.ShortDescription).HasMaxLength(500).IsRequired();
        builder.Property(p => p.Description).HasColumnType("text").IsRequired();
        builder.Property(p => p.SubCraft).HasMaxLength(120).IsRequired();
        builder.Property(p => p.Material).HasMaxLength(240).IsRequired();
        builder.Property(p => p.Dimensions).HasMaxLength(160).IsRequired();
        builder.Property(p => p.ProductionTime).HasMaxLength(120).IsRequired();
        builder.Property(p => p.Currency).HasMaxLength(3).IsRequired();
        builder.Property(p => p.RejectionReason).HasMaxLength(500);
        builder.Property(p => p.SeoTitle).HasMaxLength(200);
        builder.Property(p => p.SeoDescription).HasMaxLength(320);

        builder.Property(p => p.ProductionType).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(p => p.DeliverySpeed).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(p => p.StockPolicy).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(p => p.ModerationStatus).HasConversion<string>().HasMaxLength(24).IsRequired();

        builder.HasIndex(p => new { p.StoreId, p.ModerationStatus, p.IsPublished });
        builder.HasIndex(p => new { p.CategoryId, p.IsPublished });
        builder.HasIndex(p => p.VendorId);

        builder.HasOne(p => p.Store)
            .WithMany(s => s.Products)
            .HasForeignKey(p => p.StoreId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(p => p.Vendor)
            .WithMany()
            .HasForeignKey(p => p.VendorId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(p => p.Category)
            .WithMany(c => c.Products)
            .HasForeignKey(p => p.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Property(p => p.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();

        builder.HasQueryFilter(p => p.DeletedAtUtc == null);
    }
}

public sealed class ProductVariantConfiguration : IEntityTypeConfiguration<ProductVariant>
{
    public void Configure(EntityTypeBuilder<ProductVariant> builder)
    {
        builder.ToTable("catalog_product_variants");

        builder.HasKey(v => v.Id);
        builder.Property(v => v.Id).ValueGeneratedNever();

        builder.Property(v => v.Name).HasMaxLength(160).IsRequired();
        builder.Property(v => v.Sku).HasMaxLength(80).IsRequired();
        builder.HasIndex(v => v.Sku).IsUnique();
        builder.Property(v => v.OptionsJson).HasColumnType("text").IsRequired();

        builder.HasOne(v => v.Product)
            .WithMany(p => p.Variants)
            .HasForeignKey(v => v.ProductId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasQueryFilter(v => v.DeletedAtUtc == null);
    }
}

public sealed class ProductStockConfiguration : IEntityTypeConfiguration<ProductStock>
{
    public void Configure(EntityTypeBuilder<ProductStock> builder)
    {
        builder.ToTable("catalog_product_stocks", table =>
        {
            table.HasCheckConstraint("ck_stock_non_negative", "\"QuantityOnHand\" >= 0");
            table.HasCheckConstraint("ck_reserved_non_negative", "\"ReservedQuantity\" >= 0");
        });

        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id).ValueGeneratedNever();

        builder.HasIndex(s => new { s.ProductId, s.VariantId }).IsUnique();

        builder.HasOne(s => s.Product)
            .WithMany(p => p.Stocks)
            .HasForeignKey(s => s.ProductId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(s => s.Variant)
            .WithOne(v => v.Stock)
            .HasForeignKey<ProductStock>(s => s.VariantId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Property(s => s.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}

public sealed class StockMovementConfiguration : IEntityTypeConfiguration<StockMovement>
{
    public void Configure(EntityTypeBuilder<StockMovement> builder)
    {
        builder.ToTable("catalog_stock_movements");

        builder.HasKey(m => m.Id);
        builder.Property(m => m.Id).ValueGeneratedNever();
        builder.Property(m => m.Reason).HasMaxLength(300).IsRequired();
        builder.Property(m => m.CorrelationId).HasMaxLength(80).IsRequired();

        builder.HasIndex(m => new { m.ProductStockId, m.OccurredAtUtc });
    }
}

public sealed class ProductImageConfiguration : IEntityTypeConfiguration<ProductImage>
{
    public void Configure(EntityTypeBuilder<ProductImage> builder)
    {
        builder.ToTable("catalog_product_images");

        builder.HasKey(i => i.Id);
        builder.Property(i => i.Id).ValueGeneratedNever();
        builder.Property(i => i.MediaAssetId);
        builder.HasIndex(i => i.MediaAssetId);
        builder.Property(i => i.ObjectKey).HasMaxLength(300).IsRequired();
        builder.Property(i => i.Url).HasMaxLength(500).IsRequired();
        builder.Property(i => i.AltText).HasMaxLength(240);
        builder.Property(i => i.ImageType).HasMaxLength(40).IsRequired();

        builder.HasIndex(i => new { i.ProductId, i.DisplayOrder });

        builder.HasOne(i => i.Product)
            .WithMany(p => p.Images)
            .HasForeignKey(i => i.ProductId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
