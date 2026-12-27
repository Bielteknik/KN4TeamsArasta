using Arasta.Domain.Audit;

namespace Arasta.Application.Audit;

public interface IAuditLogService
{
    Task WriteAsync(AuditLogEntry entry, CancellationToken cancellationToken = default);
}
