using Arasta.Application.Audit;
using Arasta.Domain.Audit;
using Arasta.Infrastructure.Persistence;

namespace Arasta.Infrastructure.Audit;

public sealed class EfAuditLogService(ArastaDbContext dbContext) : IAuditLogService
{
    public async Task WriteAsync(AuditLogEntry entry, CancellationToken cancellationToken = default)
    {
        dbContext.AuditLogs.Add(entry);
        await dbContext.SaveChangesAsync(cancellationToken);
    }
}
