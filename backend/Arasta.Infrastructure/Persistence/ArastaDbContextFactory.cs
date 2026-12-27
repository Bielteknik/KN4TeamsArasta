using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Arasta.Infrastructure.Persistence;

public sealed class ArastaDbContextFactory : IDesignTimeDbContextFactory<ArastaDbContext>
{
    public ArastaDbContext CreateDbContext(string[] args)
    {
        var connectionString =
            Environment.GetEnvironmentVariable("ARASTA_DESIGNTIME_CONNECTION_STRING")
            ?? "Host=localhost;Port=5432;Database=arasta_dev;Username=arasta;Password=design_time_only";

        var optionsBuilder = new DbContextOptionsBuilder<ArastaDbContext>();
        optionsBuilder.UseNpgsql(connectionString, npgsql =>
            npgsql.MigrationsHistoryTable("__ef_migrations_history"));

        return new ArastaDbContext(optionsBuilder.Options);
    }
}
