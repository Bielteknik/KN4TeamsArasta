using Arasta.Domain.Audit;
using Arasta.Domain.Catalog;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Infrastructure.Persistence;

public sealed class ArastaDbContext(DbContextOptions<ArastaDbContext> options)
    : IdentityDbContext<ApplicationUser, ApplicationRole, Guid>(options)
{
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<AuditLogEntry> AuditLogs => Set<AuditLogEntry>();

    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Vendor> Vendors => Set<Vendor>();
    public DbSet<Store> Stores => Set<Store>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<ProductVariant> ProductVariants => Set<ProductVariant>();
    public DbSet<ProductStock> ProductStocks => Set<ProductStock>();
    public DbSet<StockMovement> StockMovements => Set<StockMovement>();
    public DbSet<ProductImage> ProductImages => Set<ProductImage>();
    public DbSet<Collection> Collections => Set<Collection>();
    public DbSet<CollectionProduct> CollectionProducts => Set<CollectionProduct>();
    public DbSet<ProductModerationRecord> ProductModerations => Set<ProductModerationRecord>();
    public DbSet<StoreModerationRecord> StoreModerations => Set<StoreModerationRecord>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        // Map Identity tables into the 'public' schema with explicit prefixes
        builder.Entity<ApplicationRole>().ToTable("identity_roles");
        builder.Entity<IdentityUserRole<Guid>>().ToTable("identity_user_roles");
        builder.Entity<IdentityUserClaim<Guid>>().ToTable("identity_user_claims");
        builder.Entity<IdentityUserLogin<Guid>>().ToTable("identity_user_logins");
        builder.Entity<IdentityRoleClaim<Guid>>().ToTable("identity_role_claims");
        builder.Entity<IdentityUserToken<Guid>>().ToTable("identity_user_tokens");

        builder.ApplyConfigurationsFromAssembly(typeof(ArastaDbContext).Assembly);
    }

    public override int SaveChanges()
    {
        EnforceAuditAppendOnly();
        return base.SaveChanges();
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        EnforceAuditAppendOnly();
        return base.SaveChangesAsync(cancellationToken);
    }

    private void EnforceAuditAppendOnly()
    {
        var invalidAuditMutations = ChangeTracker.Entries<AuditLogEntry>()
            .Where(e => e.State is EntityState.Modified or EntityState.Deleted)
            .ToList();

        if (invalidAuditMutations.Count > 0)
        {
            throw new InvalidOperationException(
                "AuditLogEntry records are append-only and cannot be modified or deleted.");
        }
    }
}
