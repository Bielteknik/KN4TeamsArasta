using Arasta.Domain.Media;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Arasta.Infrastructure.Persistence.Configurations.Media;

public sealed class MediaFolderConfiguration : IEntityTypeConfiguration<MediaFolder>
{
    public void Configure(EntityTypeBuilder<MediaFolder> builder)
    {
        builder.ToTable("media_folders");

        builder.HasKey(f => f.Id);
        builder.Property(f => f.Id).ValueGeneratedNever();
        builder.Property(f => f.Name).HasMaxLength(120).IsRequired();
        builder.Property(f => f.Slug).HasMaxLength(160).IsRequired();
        builder.HasIndex(f => f.Slug).IsUnique();

        builder.HasOne(f => f.ParentFolder)
            .WithMany(f => f.Children)
            .HasForeignKey(f => f.ParentFolderId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class MediaAssetConfiguration : IEntityTypeConfiguration<MediaAsset>
{
    public void Configure(EntityTypeBuilder<MediaAsset> builder)
    {
        builder.ToTable("media_assets", table =>
        {
            table.HasCheckConstraint("ck_media_asset_file_size_non_negative", "\"FileSize\" >= 0");
        });

        builder.HasKey(a => a.Id);
        builder.Property(a => a.Id).ValueGeneratedNever();

        builder.Property(a => a.FileName).HasMaxLength(200).IsRequired();
        builder.Property(a => a.OriginalFileName).HasMaxLength(240).IsRequired();
        builder.Property(a => a.StorageProvider).HasMaxLength(32).IsRequired();
        builder.Property(a => a.StorageKey).HasMaxLength(400).IsRequired();
        builder.HasIndex(a => a.StorageKey).IsUnique();

        builder.Property(a => a.ContentType).HasMaxLength(80).IsRequired();
        builder.Property(a => a.Format).HasMaxLength(20).IsRequired();
        builder.Property(a => a.Checksum).HasMaxLength(128).IsRequired();
        builder.Property(a => a.AltText).HasMaxLength(300).IsRequired();
        builder.Property(a => a.Title).HasMaxLength(240).IsRequired();
        builder.Property(a => a.Status).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(a => a.ProcessingError).HasMaxLength(500);

        builder.HasIndex(a => new { a.Status, a.CreatedAtUtc });
        builder.HasIndex(a => a.FolderId);

        builder.HasOne(a => a.Folder)
            .WithMany(f => f.Assets)
            .HasForeignKey(a => a.FolderId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Property(a => a.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}

public sealed class MediaVariantConfiguration : IEntityTypeConfiguration<MediaVariant>
{
    public void Configure(EntityTypeBuilder<MediaVariant> builder)
    {
        builder.ToTable("media_variants", table =>
        {
            table.HasCheckConstraint("ck_media_variant_dimensions_non_negative", "\"Width\" >= 0 AND \"Height\" >= 0");
        });

        builder.HasKey(v => v.Id);
        builder.Property(v => v.Id).ValueGeneratedNever();

        builder.Property(v => v.VariantKind).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(v => v.StorageKey).HasMaxLength(400).IsRequired();
        builder.Property(v => v.Format).HasMaxLength(20).IsRequired();
        builder.Property(v => v.ContentType).HasMaxLength(80).IsRequired();

        builder.HasIndex(v => new { v.MediaAssetId, v.VariantKind, v.Format }).IsUnique();

        builder.HasOne(v => v.MediaAsset)
            .WithMany(a => a.Variants)
            .HasForeignKey(v => v.MediaAssetId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class MediaUsageConfiguration : IEntityTypeConfiguration<MediaUsage>
{
    public void Configure(EntityTypeBuilder<MediaUsage> builder)
    {
        builder.ToTable("media_usages");

        builder.HasKey(u => u.Id);
        builder.Property(u => u.Id).ValueGeneratedNever();

        builder.Property(u => u.TargetType).HasConversion<string>().HasMaxLength(40).IsRequired();
        builder.Property(u => u.FieldName).HasMaxLength(80).IsRequired();

        builder.HasIndex(u => new { u.MediaAssetId, u.TargetType, u.TargetId, u.FieldName }).IsUnique();
        builder.HasIndex(u => new { u.TargetType, u.TargetId });

        builder.HasOne(u => u.MediaAsset)
            .WithMany(a => a.Usages)
            .HasForeignKey(u => u.MediaAssetId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class MediaUploadSessionConfiguration : IEntityTypeConfiguration<MediaUploadSession>
{
    public void Configure(EntityTypeBuilder<MediaUploadSession> builder)
    {
        builder.ToTable("media_upload_sessions");

        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id).ValueGeneratedNever();

        builder.Property(s => s.StorageProvider).HasMaxLength(32).IsRequired();
        builder.Property(s => s.StorageKey).HasMaxLength(400).IsRequired();
        builder.Property(s => s.ExpectedContentType).HasMaxLength(80).IsRequired();
        builder.Property(s => s.UploadUrl).HasMaxLength(1500).IsRequired();

        builder.HasIndex(s => new { s.MediaAssetId, s.IsCompleted });

        builder.HasOne(s => s.MediaAsset)
            .WithMany(a => a.UploadSessions)
            .HasForeignKey(s => s.MediaAssetId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
