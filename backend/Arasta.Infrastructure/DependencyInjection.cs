using Arasta.Application.Audit;
using Arasta.Application.Auth;
using Arasta.Application.Payments;
using Arasta.Application.Search;
using Arasta.Application.Storage;
using Arasta.Infrastructure.Audit;
using Arasta.Infrastructure.Auth;
using Arasta.Infrastructure.Cms;
using Arasta.Infrastructure.Commerce;
using Arasta.Infrastructure.Finance;
using Arasta.Infrastructure.Identity;
using Arasta.Infrastructure.Payments;
using Arasta.Infrastructure.Persistence;
using Arasta.Infrastructure.Search;
using Arasta.Infrastructure.Storage;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace Arasta.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddArastaInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.SectionName));
        services.Configure<CommercePricingOptions>(configuration.GetSection(CommercePricingOptions.SectionName));
        services.Configure<PaymentsOptions>(configuration.GetSection(PaymentsOptions.SectionName));
        services.Configure<StorageOptions>(configuration.GetSection(StorageOptions.SectionName));
        services.AddHttpClient("S3Storage");

        services.AddDbContext<ArastaDbContext>((sp, options) =>
        {
            var config = sp.GetRequiredService<IConfiguration>();
            var connectionString = config.GetConnectionString("DefaultConnection");
            if (string.IsNullOrWhiteSpace(connectionString))
            {
                throw new InvalidOperationException(
                    "ConnectionStrings:DefaultConnection is not configured.");
            }

            options.UseNpgsql(connectionString, npgsql =>
                npgsql.MigrationsHistoryTable("__ef_migrations_history"));
        });

        services
            .AddIdentityCore<ApplicationUser>(options =>
            {
                options.User.RequireUniqueEmail = true;
                options.SignIn.RequireConfirmedEmail = false;
                options.Password.RequiredLength = 8;
                options.Password.RequireDigit = true;
                options.Password.RequireLowercase = true;
                options.Password.RequireUppercase = true;
                options.Password.RequireNonAlphanumeric = false;
                options.Lockout.AllowedForNewUsers = true;
                options.Lockout.MaxFailedAccessAttempts = 5;
                options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
            })
            .AddRoles<ApplicationRole>()
            .AddEntityFrameworkStores<ArastaDbContext>()
            .AddSignInManager()
            .AddDefaultTokenProviders();

        services.AddScoped<ITokenService, JwtTokenService>();
        services.AddSingleton<IEmailSender, UnconfiguredEmailSender>();
        services.AddSingleton<LocalDevObjectStorageService>();
        services.AddSingleton<S3ObjectStorageService>();
        services.AddSingleton<UnconfiguredObjectStorageService>();
        services.AddSingleton<IObjectStorageService>(sp =>
        {
            var opts = sp.GetRequiredService<IOptions<StorageOptions>>().Value;
            if (string.Equals(opts.Provider, "LocalDev", StringComparison.OrdinalIgnoreCase))
            {
                return sp.GetRequiredService<LocalDevObjectStorageService>();
            }
            if (string.Equals(opts.Provider, "S3", StringComparison.OrdinalIgnoreCase))
            {
                return sp.GetRequiredService<S3ObjectStorageService>();
            }
            return sp.GetRequiredService<UnconfiguredObjectStorageService>();
        });
        services.AddScoped<IAuditLogService, EfAuditLogService>();
        services.AddScoped<ISearchEngineService, PostgresSearchEngineService>();
        services.AddScoped<CartPricingLoader>();
        services.AddScoped<FinanceLedgerService>();
        services.AddScoped<CmsScheduledPublisher>();
        services.AddHostedService<CmsScheduledPublishingWorker>();

        services.AddScoped<IPaymentProviderAdapter, DemoPaymentProviderAdapter>();
        services.AddScoped<IPaymentProviderAdapter, IyzicoPaymentProviderAdapter>();
        services.AddScoped<IPaymentProviderAdapter, PayTrPaymentProviderAdapter>();

        return services;
    }
}
