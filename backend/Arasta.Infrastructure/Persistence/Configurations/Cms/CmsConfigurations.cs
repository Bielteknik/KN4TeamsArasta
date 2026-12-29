using Arasta.Domain.Cms;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Arasta.Infrastructure.Persistence.Configurations.Cms;

public sealed class ContentItemConfiguration : IEntityTypeConfiguration<ContentItem>
{
    public void Configure(EntityTypeBuilder<ContentItem> builder)
    {
        builder.ToTable("cms_content_items", table =>
        {
            table.HasCheckConstraint("ck_cms_content_item_revision_positive", "\"CurrentRevisionNumber\" >= 1");
        });

        builder.HasKey(c => c.Id);
        builder.Property(c => c.Id).ValueGeneratedNever();

        builder.Property(c => c.ContentType).HasConversion<string>().HasMaxLength(40).IsRequired();
        builder.Property(c => c.Title).HasMaxLength(240).IsRequired();
        builder.Property(c => c.Slug).HasMaxLength(180).IsRequired();
        builder.HasIndex(c => c.Slug).IsUnique();

        builder.Property(c => c.Summary).HasMaxLength(1000).IsRequired();
        builder.Property(c => c.Content).HasColumnType("text").IsRequired();
        builder.Property(c => c.Status).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(c => c.CoverImageId).HasMaxLength(256);
        builder.Property(c => c.Category).HasMaxLength(120);
        builder.Property(c => c.TagsJson).HasColumnType("text").IsRequired();
        builder.Property(c => c.MetadataJson).HasColumnType("text").IsRequired();

        builder.HasIndex(c => new { c.ContentType, c.Status, c.PublishedAtUtc });
        builder.HasIndex(c => new { c.Status, c.ScheduledAtUtc });

        builder.Property(c => c.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}

public sealed class ContentRevisionConfiguration : IEntityTypeConfiguration<ContentRevision>
{
    public void Configure(EntityTypeBuilder<ContentRevision> builder)
    {
        builder.ToTable("cms_content_revisions", table =>
        {
            table.HasCheckConstraint("ck_cms_revision_number_positive", "\"RevisionNumber\" >= 1");
        });

        builder.HasKey(r => r.Id);
        builder.Property(r => r.Id).ValueGeneratedNever();

        builder.Property(r => r.Title).HasMaxLength(240).IsRequired();
        builder.Property(r => r.Summary).HasMaxLength(1000).IsRequired();
        builder.Property(r => r.Content).HasColumnType("text").IsRequired();
        builder.Property(r => r.CoverImageId).HasMaxLength(256);
        builder.Property(r => r.MetadataJson).HasColumnType("text").IsRequired();
        builder.Property(r => r.StatusAtRevision).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(r => r.ChangeNote).HasMaxLength(500).IsRequired();
        builder.Property(r => r.CreatedByName).HasMaxLength(160).IsRequired();

        builder.HasIndex(r => new { r.ContentItemId, r.RevisionNumber }).IsUnique();

        builder.HasOne(r => r.ContentItem)
            .WithMany(c => c.Revisions)
            .HasForeignKey(r => r.ContentItemId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class ContentPublicationConfiguration : IEntityTypeConfiguration<ContentPublication>
{
    public void Configure(EntityTypeBuilder<ContentPublication> builder)
    {
        builder.ToTable("cms_content_publications");

        builder.HasKey(p => p.Id);
        builder.Property(p => p.Id).ValueGeneratedNever();

        builder.Property(p => p.Action).HasMaxLength(32).IsRequired();
        builder.Property(p => p.ActorName).HasMaxLength(160).IsRequired();
        builder.Property(p => p.Note).HasMaxLength(500).IsRequired();

        builder.HasIndex(p => new { p.ContentItemId, p.CreatedAtUtc });

        builder.HasOne(p => p.ContentItem)
            .WithMany(c => c.Publications)
            .HasForeignKey(p => p.ContentItemId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(p => p.Revision)
            .WithMany()
            .HasForeignKey(p => p.RevisionId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class ContentPageConfiguration : IEntityTypeConfiguration<ContentPage>
{
    public void Configure(EntityTypeBuilder<ContentPage> builder)
    {
        builder.ToTable("cms_content_pages");

        builder.HasKey(p => p.Id);
        builder.Property(p => p.Id).ValueGeneratedNever();

        builder.Property(p => p.Slug).HasMaxLength(160).IsRequired();
        builder.HasIndex(p => p.Slug).IsUnique();

        builder.Property(p => p.Title).HasMaxLength(200).IsRequired();
        builder.Property(p => p.Description).HasMaxLength(600).IsRequired();
        builder.Property(p => p.Status).HasConversion<string>().HasMaxLength(24).IsRequired();

        builder.HasIndex(p => new { p.Status, p.PublishedAtUtc });

        builder.HasOne(p => p.ContentItem)
            .WithMany()
            .HasForeignKey(p => p.ContentItemId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Property(p => p.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}

public sealed class ContentSectionConfiguration : IEntityTypeConfiguration<ContentSection>
{
    public void Configure(EntityTypeBuilder<ContentSection> builder)
    {
        builder.ToTable("cms_content_sections", table =>
        {
            table.HasCheckConstraint("ck_cms_section_sort_order_non_negative", "\"SortOrder\" >= 0");
        });

        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id).ValueGeneratedNever();

        builder.Property(s => s.SectionType).HasConversion<string>().HasMaxLength(40).IsRequired();
        builder.Property(s => s.Title).HasMaxLength(200).IsRequired();
        builder.Property(s => s.SettingsJson).HasColumnType("jsonb").IsRequired();
        builder.Property(s => s.ContentDataJson).HasColumnType("jsonb").IsRequired();

        builder.HasIndex(s => new { s.PageId, s.SortOrder });

        builder.HasOne(s => s.Page)
            .WithMany(p => p.Sections)
            .HasForeignKey(s => s.PageId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
