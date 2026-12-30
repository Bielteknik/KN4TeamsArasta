using Arasta.Domain.Search;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Arasta.Infrastructure.Persistence.Configurations.Search;

public sealed class SearchHistoryRecordConfiguration : IEntityTypeConfiguration<SearchHistoryRecord>
{
    public void Configure(EntityTypeBuilder<SearchHistoryRecord> builder)
    {
        builder.ToTable("search_history");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.UserId).IsRequired();
        builder.Property(x => x.QueryText).HasMaxLength(120).IsRequired();
        builder.Property(x => x.NormalizedQuery).HasMaxLength(120).IsRequired();
        builder.Property(x => x.Scope).HasMaxLength(32).IsRequired();
        builder.Property(x => x.ResultCount).IsRequired();
        builder.Property(x => x.CreatedAtUtc).IsRequired();
        builder.Property(x => x.LastSearchedAtUtc).IsRequired();

        builder.HasIndex(x => new { x.UserId, x.NormalizedQuery }).IsUnique();
        builder.HasIndex(x => new { x.UserId, x.LastSearchedAtUtc });
    }
}

public sealed class SearchQueryStatConfiguration : IEntityTypeConfiguration<SearchQueryStat>
{
    public void Configure(EntityTypeBuilder<SearchQueryStat> builder)
    {
        builder.ToTable("search_query_stats");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.NormalizedQuery).HasMaxLength(120).IsRequired();
        builder.Property(x => x.DisplayQuery).HasMaxLength(120).IsRequired();
        builder.Property(x => x.SearchCount).IsRequired();
        builder.Property(x => x.LastResultCount).IsRequired();
        builder.Property(x => x.LastSearchedAtUtc).IsRequired();

        builder.HasIndex(x => x.NormalizedQuery).IsUnique();
        builder.HasIndex(x => x.SearchCount);
    }
}
