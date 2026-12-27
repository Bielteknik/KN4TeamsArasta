using Arasta.Domain.Identity;
using Microsoft.AspNetCore.Identity;

namespace Arasta.Infrastructure.Identity;

public sealed class ApplicationUser : IdentityUser<Guid>
{
    public string FullName { get; set; } = string.Empty;
    public UserType UserType { get; set; } = UserType.Customer;
    public AccountStatus AccountStatus { get; set; } = AccountStatus.Active;
    public bool IsActive { get; set; } = true;
    public bool SmsEnabled { get; private set; } = false;
    public string? AdminRoleId { get; set; }
    public string? Department { get; set; }
    public string? SuspensionReason { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? LastLoginAtUtc { get; set; }
    public DateTimeOffset? DeletedAtUtc { get; set; }
    public uint RowVersion { get; set; }
}

public sealed class ApplicationRole : IdentityRole<Guid>
{
    public string? Description { get; set; }
}
