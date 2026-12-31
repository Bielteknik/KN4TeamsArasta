using Arasta.Domain.Account;
using Arasta.Domain.Admin;
using Arasta.Domain.Audit;
using Arasta.Domain.Catalog;
using Arasta.Domain.Cms;
using Arasta.Domain.Commerce;
using Arasta.Domain.Finance;
using Arasta.Domain.Identity;
using Arasta.Domain.Media;
using Arasta.Domain.Search;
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

    public DbSet<Cart> Carts => Set<Cart>();
    public DbSet<CartItem> CartItems => Set<CartItem>();
    public DbSet<CheckoutIdempotencyRecord> CheckoutIdempotencyRecords => Set<CheckoutIdempotencyRecord>();
    public DbSet<MasterOrder> MasterOrders => Set<MasterOrder>();
    public DbSet<SubOrder> SubOrders => Set<SubOrder>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();
    public DbSet<PaymentTransaction> PaymentTransactions => Set<PaymentTransaction>();
    public DbSet<PaymentWebhookEvent> PaymentWebhookEvents => Set<PaymentWebhookEvent>();
    public DbSet<AfterSalesRequest> AfterSalesRequests => Set<AfterSalesRequest>();
    public DbSet<FinanceLedgerEntry> FinanceLedgerEntries => Set<FinanceLedgerEntry>();

    public DbSet<ContentItem> ContentItems => Set<ContentItem>();
    public DbSet<ContentRevision> ContentRevisions => Set<ContentRevision>();
    public DbSet<ContentPublication> ContentPublications => Set<ContentPublication>();
    public DbSet<ContentPage> ContentPages => Set<ContentPage>();
    public DbSet<ContentSection> ContentSections => Set<ContentSection>();

    public DbSet<MediaFolder> MediaFolders => Set<MediaFolder>();
    public DbSet<MediaAsset> MediaAssets => Set<MediaAsset>();
    public DbSet<MediaVariant> MediaVariants => Set<MediaVariant>();
    public DbSet<MediaUsage> MediaUsages => Set<MediaUsage>();
    public DbSet<MediaUploadSession> MediaUploadSessions => Set<MediaUploadSession>();

    public DbSet<PayoutPeriod> PayoutPeriods => Set<PayoutPeriod>();
    public DbSet<VendorPayout> VendorPayouts => Set<VendorPayout>();
    public DbSet<VendorPayoutItem> VendorPayoutItems => Set<VendorPayoutItem>();
    public DbSet<FinanceReconciliation> FinanceReconciliations => Set<FinanceReconciliation>();

    public DbSet<CustomerProfileRecord> CustomerProfiles => Set<CustomerProfileRecord>();
    public DbSet<CustomerAddressRecord> CustomerAddresses => Set<CustomerAddressRecord>();
    public DbSet<CustomerFavorite> CustomerFavorites => Set<CustomerFavorite>();
    public DbSet<MessageThread> MessageThreads => Set<MessageThread>();
    public DbSet<MessageEntry> MessageEntries => Set<MessageEntry>();
    public DbSet<UserNotification> UserNotifications => Set<UserNotification>();

    public DbSet<SearchHistoryRecord> SearchHistories => Set<SearchHistoryRecord>();
    public DbSet<SearchQueryStat> SearchQueryStats => Set<SearchQueryStat>();

    public DbSet<CampaignCoupon> CampaignCoupons => Set<CampaignCoupon>();
    public DbSet<SupportTicket> SupportTickets => Set<SupportTicket>();
    public DbSet<SupportTicketMessage> SupportTicketMessages => Set<SupportTicketMessage>();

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
        EnforceFinanceLedgerAppendOnly();
        return base.SaveChanges();
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        EnforceAuditAppendOnly();
        EnforceFinanceLedgerAppendOnly();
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

    private void EnforceFinanceLedgerAppendOnly()
    {
        var invalidLedgerMutations = ChangeTracker.Entries<FinanceLedgerEntry>()
            .Where(e => e.State is EntityState.Modified or EntityState.Deleted)
            .ToList();

        if (invalidLedgerMutations.Count > 0)
        {
            throw new InvalidOperationException(
                "FinanceLedgerEntry records are append-only and cannot be modified or deleted.");
        }
    }
}
