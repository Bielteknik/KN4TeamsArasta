using Arasta.Application.Audit;
using Arasta.Domain.Audit;
using Arasta.Domain.Cms;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Arasta.Infrastructure.Cms;

public sealed class CmsScheduledPublisher(
    ArastaDbContext dbContext,
    IAuditLogService auditLogService)
{
    public async Task<int> PublishDueScheduledAsync(
        DateTimeOffset? nowUtc = null,
        CancellationToken cancellationToken = default)
    {
        var now = nowUtc ?? DateTimeOffset.UtcNow;
        var count = 0;

        var dueItems = await dbContext.ContentItems
            .Include(c => c.Revisions)
            .Where(c => c.Status == CmsContentStatus.Scheduled &&
                        c.ScheduledAtUtc != null &&
                        c.ScheduledAtUtc <= now)
            .ToListAsync(cancellationToken);

        foreach (var item in dueItems)
        {
            var latestRev = item.Revisions
                .OrderByDescending(r => r.RevisionNumber)
                .FirstOrDefault();

            item.Status = CmsContentStatus.Published;
            item.PublishedAtUtc = now;
            item.UpdatedAtUtc = now;
            if (latestRev is not null)
            {
                item.PublishedRevisionId = latestRev.Id;
                dbContext.ContentPublications.Add(new ContentPublication
                {
                    Id = Guid.NewGuid(),
                    ContentItemId = item.Id,
                    RevisionId = latestRev.Id,
                    Action = "ScheduledPublished",
                    ScheduledAtUtc = item.ScheduledAtUtc,
                    PublishedAtUtc = now,
                    ActorUserId = Guid.Empty,
                    ActorName = "CmsScheduledPublisher",
                    Note = "Zamanlanmış içerik otomatik olarak yayınlandı.",
                    CreatedAtUtc = now
                });
            }

            await auditLogService.WriteAsync(
                AuditLogEntry.Create(
                    Guid.Empty,
                    "CmsScheduledPublisher",
                    "system",
                    "approve",
                    AdminModuleIds.Icerik,
                    "ContentItem",
                    item.Id.ToString(),
                    "Zamanlanmış içerik yayınlandı",
                    "{\"status\":\"Scheduled\"}",
                    "{\"status\":\"Published\"}",
                    Guid.NewGuid().ToString("N"),
                    AuditResult.Success,
                    AuditSeverity.Info),
                cancellationToken);

            count++;
        }

        var duePages = await dbContext.ContentPages
            .Where(p => p.Status == CmsContentStatus.Scheduled &&
                        p.ScheduledAtUtc != null &&
                        p.ScheduledAtUtc <= now)
            .ToListAsync(cancellationToken);

        foreach (var page in duePages)
        {
            page.Status = CmsContentStatus.Published;
            page.PublishedAtUtc = now;
            page.UpdatedAtUtc = now;

            await auditLogService.WriteAsync(
                AuditLogEntry.Create(
                    Guid.Empty,
                    "CmsScheduledPublisher",
                    "system",
                    "approve",
                    AdminModuleIds.Icerik,
                    "ContentPage",
                    page.Id.ToString(),
                    "Zamanlanmış sayfa yayınlandı",
                    "{\"status\":\"Scheduled\"}",
                    "{\"status\":\"Published\"}",
                    Guid.NewGuid().ToString("N"),
                    AuditResult.Success,
                    AuditSeverity.Info),
                cancellationToken);

            count++;
        }

        if (count > 0)
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return count;
    }
}

public sealed class CmsScheduledPublishingWorker(
    IServiceScopeFactory scopeFactory,
    IConfiguration configuration,
    IHostEnvironment environment,
    ILogger<CmsScheduledPublishingWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (environment.IsEnvironment("Testing") ||
            string.Equals(configuration["Cms:EnableScheduledPublisher"], "false", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(60));
        while (!stoppingToken.IsCancellationRequested &&
               await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var publisher = scope.ServiceProvider.GetRequiredService<CmsScheduledPublisher>();
                await publisher.PublishDueScheduledAsync(cancellationToken: stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "CMS zamanlanmış yayınlama görevi sırasında hata oluştu.");
            }
        }
    }
}
