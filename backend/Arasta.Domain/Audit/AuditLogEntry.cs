namespace Arasta.Domain.Audit;

public enum AuditResult
{
    Success = 0,
    Rejected = 1,
    Error = 2
}

public enum AuditSeverity
{
    Info = 0,
    Warning = 1,
    Critical = 2
}

/// <summary>
/// Append-only audit log entry. No mutation or deletion methods are exposed.
/// </summary>
public sealed class AuditLogEntry
{
    public Guid Id { get; private init; } = Guid.NewGuid();
    public Guid? ActorUserId { get; private init; }
    public string Actor { get; private init; } = string.Empty;
    public string? ActorRoleId { get; private init; }
    public string Action { get; private init; } = string.Empty;
    public string Module { get; private init; } = string.Empty;
    public string Entity { get; private init; } = string.Empty;
    public string? EntityId { get; private init; }
    public string? Reason { get; private init; }
    public string? BeforeSnapshot { get; private init; }
    public string? AfterSnapshot { get; private init; }
    public string CorrelationId { get; private init; } = string.Empty;
    public DateTimeOffset TimestampUtc { get; private init; } = DateTimeOffset.UtcNow;
    public AuditResult Result { get; private init; }
    public AuditSeverity Severity { get; private init; }

    private AuditLogEntry() { }

    public static AuditLogEntry Create(
        Guid? actorUserId,
        string actor,
        string? actorRoleId,
        string action,
        string module,
        string entity,
        string? entityId,
        string? reason,
        string? beforeSnapshot,
        string? afterSnapshot,
        string correlationId,
        AuditResult result,
        AuditSeverity severity = AuditSeverity.Info)
    {
        return new AuditLogEntry
        {
            Id = Guid.NewGuid(),
            ActorUserId = actorUserId,
            Actor = string.IsNullOrWhiteSpace(actor) ? "anonymous" : actor,
            ActorRoleId = actorRoleId,
            Action = action,
            Module = module,
            Entity = entity,
            EntityId = entityId,
            Reason = reason,
            BeforeSnapshot = AuditSnapshotSanitizer.SanitizeJson(beforeSnapshot),
            AfterSnapshot = AuditSnapshotSanitizer.SanitizeJson(afterSnapshot),
            CorrelationId = string.IsNullOrWhiteSpace(correlationId) ? $"corr-{Guid.NewGuid():N}"[..13] : correlationId,
            TimestampUtc = DateTimeOffset.UtcNow,
            Result = result,
            Severity = severity
        };
    }
}
