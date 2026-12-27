using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using Arasta.Application.Admin;
using Arasta.Application.Auth;
using Arasta.Domain.Audit;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Auth;
using Arasta.Infrastructure.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using Npgsql;

namespace Arasta.IntegrationTests;

public sealed class RealPostgresApiFactory : WebApplicationFactory<Program>
{
    public const string TestJwtKey = "TEST_ONLY_SIGNING_KEY_AT_LEAST_32_CHARS_LONG_2026";

    public static string GetConnectionString()
    {
        var connStr =
            Environment.GetEnvironmentVariable("ARASTA_TEST_CONNECTION_STRING") ??
            Environment.GetEnvironmentVariable("ARASTA_DESIGNTIME_CONNECTION_STRING");

        if (string.IsNullOrWhiteSpace(connStr))
        {
            throw new InvalidOperationException(
                "Real PostgreSQL integration tests require ARASTA_TEST_CONNECTION_STRING or ARASTA_DESIGNTIME_CONNECTION_STRING.");
        }

        return connStr;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        var connStr = GetConnectionString();
        builder.UseEnvironment("Testing");

        builder.ConfigureAppConfiguration((_, config) =>
        {
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = connStr,
                ["Jwt:Issuer"] = "https://api.arasta.org.tr",
                ["Jwt:Audience"] = "https://arasta.org.tr",
                ["Jwt:SigningKey"] = TestJwtKey,
                ["Jwt:AccessTokenMinutes"] = "15",
                ["Jwt:RefreshTokenDays"] = "7",
                ["Jwt:AdminRefreshTokenHours"] = "8",
                ["Cors:AllowedOrigins:0"] = "http://localhost:3000"
            });
        });
    }
}

public sealed class PostgresRealIntegrationTests : IClassFixture<RealPostgresApiFactory>
{
    private readonly RealPostgresApiFactory _factory;
    private readonly HttpClient _client;

    public PostgresRealIntegrationTests(RealPostgresApiFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            HandleCookies = false
        });
    }

    [Fact]
    public async Task Postgres_Schema_Constraints_Indexes_And_Utc_Are_Valid()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();

        Assert.True(await db.Database.CanConnectAsync());

        await using var conn = new NpgsqlConnection(RealPostgresApiFactory.GetConnectionString());
        await conn.OpenAsync();

        // Check PostgreSQL version
        await using (var verCmd = new NpgsqlCommand("SELECT version();", conn))
        {
            var version = (await verCmd.ExecuteScalarAsync())?.ToString() ?? string.Empty;
            Assert.Contains("PostgreSQL", version);
        }

        // Verify expected tables exist in public schema
        var expectedTables = new[]
        {
            "identity_users", "identity_roles", "identity_refresh_tokens",
            "audit_logs", "__ef_migrations_history"
        };

        foreach (var table in expectedTables)
        {
            await using var cmd = new NpgsqlCommand(
                "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name = @t;",
                conn);
            cmd.Parameters.AddWithValue("t", table);
            var count = Convert.ToInt64(await cmd.ExecuteScalarAsync());
            Assert.True(count == 1, $"Expected table '{table}' to exist.");
        }

        // Verify UUID primary key on identity_users.Id and timestamptz on CreatedAtUtc
        await using (var colCmd = new NpgsqlCommand(
            """
            SELECT data_type FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'identity_users' AND column_name = 'Id';
            """, conn))
        {
            var idType = (await colCmd.ExecuteScalarAsync())?.ToString();
            Assert.Equal("uuid", idType);
        }

        await using (var tsCmd = new NpgsqlCommand(
            """
            SELECT data_type FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'identity_users' AND column_name = 'CreatedAtUtc';
            """, conn))
        {
            var tsType = (await tsCmd.ExecuteScalarAsync())?.ToString();
            Assert.Equal("timestamp with time zone", tsType);
        }

        // Verify ck_users_sms_disabled check constraint exists
        await using (var ckCmd = new NpgsqlCommand(
            """
            SELECT COUNT(*) FROM pg_constraint
            WHERE conname = 'ck_users_sms_disabled' AND contype = 'c';
            """, conn))
        {
            var ckCount = Convert.ToInt64(await ckCmd.ExecuteScalarAsync());
            Assert.Equal(1, ckCount);
        }

        // Verify append-only trigger trg_audit_logs_append_only exists
        await using (var trgCmd = new NpgsqlCommand(
            """
            SELECT COUNT(*) FROM pg_trigger
            WHERE tgname = 'trg_audit_logs_append_only' AND NOT tgisinternal;
            """, conn))
        {
            var trgCount = Convert.ToInt64(await trgCmd.ExecuteScalarAsync());
            Assert.Equal(1, trgCount);
        }
    }

    [Fact]
    public async Task AuditLogs_DatabaseTrigger_RejectsUpdateAndDelete()
    {
        var corrId = $"corr-{Guid.NewGuid():N}"[..13];
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
            var entry = AuditLogEntry.Create(
                Guid.NewGuid(),
                "IntegrationTester",
                AdminRoleIds.PlatformOwner,
                "test_trigger",
                "system",
                "AuditLog",
                "1",
                "Trigger verification",
                "{\"email\":\"test@arasta.org.tr\",\"password\":\"secret123\"}",
                "{\"phone\":\"05551234567\"}",
                corrId,
                AuditResult.Success);

            Assert.DoesNotContain("test@arasta.org.tr", entry.BeforeSnapshot);
            Assert.DoesNotContain("secret123", entry.BeforeSnapshot);
            Assert.Contains("[REDACTED]", entry.BeforeSnapshot);
            Assert.DoesNotContain("05551234567", entry.AfterSnapshot);

            db.AuditLogs.Add(entry);
            await db.SaveChangesAsync();
        }

        await using var conn = new NpgsqlConnection(RealPostgresApiFactory.GetConnectionString());
        await conn.OpenAsync();

        await using (var updateCmd = new NpgsqlCommand(
            "UPDATE audit_logs SET \"Summary\" = 'tampered' WHERE \"CorrelationId\" = @c;", conn))
        {
            updateCmd.Parameters.AddWithValue("c", corrId);
            await Assert.ThrowsAsync<PostgresException>(() => updateCmd.ExecuteNonQueryAsync());
        }

        await using (var deleteCmd = new NpgsqlCommand(
            "DELETE FROM audit_logs WHERE \"CorrelationId\" = @c;", conn))
        {
            deleteCmd.Parameters.AddWithValue("c", corrId);
            await Assert.ThrowsAsync<PostgresException>(() => deleteCmd.ExecuteNonQueryAsync());
        }
    }

    [Fact]
    public async Task HealthEndpoint_ReportsConnectedPostgres()
    {
        var response = await _client.GetAsync("/api/v1/health");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.Contains("X-Correlation-Id"));

        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("\"connected\":true", body);
        Assert.Contains("\"status\":\"healthy\"", body);
    }

    [Fact]
    public async Task Auth_Register_Login_Cookie_Csrf_RefreshRotation_And_Logout_WorkOnPostgres()
    {
        var email = $"pg.musteri.{Guid.NewGuid():N}@arasta.org.tr";
        Guid createdUserId = Guid.Empty;

        try
        {
            var regRes = await _client.PostAsJsonAsync("/api/v1/auth/register", new RegisterRequest(
                email, "ArastaTest123", "Zeynep Yılmaz", "05551112233"));
            Assert.Equal(HttpStatusCode.Created, regRes.StatusCode);

            var loginRes = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, "ArastaTest123"));
            Assert.Equal(HttpStatusCode.OK, loginRes.StatusCode);

            // Verify Set-Cookie security attributes
            Assert.True(loginRes.Headers.TryGetValues("Set-Cookie", out var setCookies));
            var refreshCookie = setCookies!.First(c => c.StartsWith("arasta_refresh_token=", StringComparison.Ordinal));
            Assert.Contains("httponly", refreshCookie, StringComparison.OrdinalIgnoreCase);
            Assert.Contains("samesite=lax", refreshCookie, StringComparison.OrdinalIgnoreCase);
            Assert.Contains("path=/api/v1/auth", refreshCookie, StringComparison.OrdinalIgnoreCase);

            var cookieValue = refreshCookie.Split(';')[0];
            var tokens = await loginRes.Content.ReadFromJsonAsync<AuthTokenResponse>();
            Assert.NotNull(tokens);
            createdUserId = tokens!.User.Id;
            Assert.False(tokens.User.SmsEnabled);
            Assert.False(tokens.User.EmailVerified);

            // /auth/me with valid Bearer token
            var meReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/auth/me");
            meReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);
            var meRes = await _client.SendAsync(meReq);
            Assert.Equal(HttpStatusCode.OK, meRes.StatusCode);

            // CSRF check: cookie-based refresh WITHOUT Origin or X-Requested-With -> 403
            var csrfUnsafeReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/refresh");
            csrfUnsafeReq.Headers.Add("Cookie", cookieValue);
            var csrfUnsafeRes = await _client.SendAsync(csrfUnsafeReq);
            Assert.Equal(HttpStatusCode.Forbidden, csrfUnsafeRes.StatusCode);

            // CSRF check: cookie-based refresh WITH disallowed Origin -> 403
            var evilOriginReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/refresh");
            evilOriginReq.Headers.Add("Cookie", cookieValue);
            evilOriginReq.Headers.Add("Origin", "https://evil.example");
            var evilOriginRes = await _client.SendAsync(evilOriginReq);
            Assert.Equal(HttpStatusCode.Forbidden, evilOriginRes.StatusCode);

            // CSRF-safe cookie-based refresh WITH X-Requested-With -> 200 and rotated token
            var safeRefreshReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/refresh");
            safeRefreshReq.Headers.Add("Cookie", cookieValue);
            safeRefreshReq.Headers.Add("X-Requested-With", "ArastaWeb");
            var safeRefreshRes = await _client.SendAsync(safeRefreshReq);
            Assert.Equal(HttpStatusCode.OK, safeRefreshRes.StatusCode);
            var rotated = await safeRefreshRes.Content.ReadFromJsonAsync<AuthTokenResponse>();
            Assert.NotNull(rotated);
            Assert.NotEqual(tokens.RefreshToken, rotated!.RefreshToken);

            // Reusing old refresh token -> 401
            var reuseRes = await _client.PostAsJsonAsync("/api/v1/auth/refresh", new RefreshRequest(tokens.RefreshToken));
            Assert.Equal(HttpStatusCode.Unauthorized, reuseRes.StatusCode);

            // Logout invalidates rotated refresh token
            var logoutRes = await _client.PostAsJsonAsync("/api/v1/auth/logout", new LogoutRequest(rotated.RefreshToken));
            Assert.Equal(HttpStatusCode.OK, logoutRes.StatusCode);

            var afterLogoutRes = await _client.PostAsJsonAsync("/api/v1/auth/refresh", new RefreshRequest(rotated.RefreshToken));
            Assert.Equal(HttpStatusCode.Unauthorized, afterLogoutRes.StatusCode);
        }
        finally
        {
            if (createdUserId != Guid.Empty)
            {
                await CleanupUserAsync(createdUserId);
            }
        }
    }

    [Fact]
    public async Task ExpiredToken_Suspended_And_InactiveUsers_AreRejected()
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(RealPostgresApiFactory.TestJwtKey));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var expiredToken = new JwtSecurityToken(
            issuer: "https://api.arasta.org.tr",
            audience: "https://arasta.org.tr",
            claims:
            [
                new Claim(JwtRegisteredClaimNames.Sub, Guid.NewGuid().ToString()),
                new Claim(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
                new Claim("user_type", "Customer"),
                new Claim("is_active", "true"),
                new Claim("account_status", "Active")
            ],
            notBefore: DateTime.UtcNow.AddMinutes(-30),
            expires: DateTime.UtcNow.AddMinutes(-5),
            signingCredentials: creds);

        var expiredReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/auth/me");
        expiredReq.Headers.Authorization = new AuthenticationHeaderValue(
            "Bearer", new JwtSecurityTokenHandler().WriteToken(expiredToken));
        var expiredRes = await _client.SendAsync(expiredReq);
        Assert.Equal(HttpStatusCode.Unauthorized, expiredRes.StatusCode);

        var suspendedId = await SeedUserAsync($"susp.{Guid.NewGuid():N}@arasta.org.tr", "ArastaTest123", UserType.Customer, null, AccountStatus.Suspended, true);
        var inactiveId = await SeedUserAsync($"inact.{Guid.NewGuid():N}@arasta.org.tr", "ArastaTest123", UserType.Customer, null, AccountStatus.Active, false);

        try
        {
            var suspEmail = await GetUserEmailAsync(suspendedId);
            var inactEmail = await GetUserEmailAsync(inactiveId);

            var suspRes = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(suspEmail, "ArastaTest123"));
            Assert.Equal(HttpStatusCode.Forbidden, suspRes.StatusCode);

            var inactRes = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(inactEmail, "ArastaTest123"));
            Assert.Equal(HttpStatusCode.Forbidden, inactRes.StatusCode);
        }
        finally
        {
            await CleanupUserAsync(suspendedId);
            await CleanupUserAsync(inactiveId);
        }
    }

    [Fact]
    public async Task Cors_AllowsConfiguredOrigin_AndBlocksDisallowedOrigin()
    {
        var allowedReq = new HttpRequestMessage(HttpMethod.Options, "/api/v1/health");
        allowedReq.Headers.Add("Origin", "http://localhost:3000");
        allowedReq.Headers.Add("Access-Control-Request-Method", "GET");
        var allowedRes = await _client.SendAsync(allowedReq);
        Assert.True(allowedRes.Headers.TryGetValues("Access-Control-Allow-Origin", out var allowOrigin));
        Assert.Equal("http://localhost:3000", allowOrigin!.Single());

        var evilReq = new HttpRequestMessage(HttpMethod.Options, "/api/v1/health");
        evilReq.Headers.Add("Origin", "https://evil.example");
        evilReq.Headers.Add("Access-Control-Request-Method", "GET");
        var evilRes = await _client.SendAsync(evilReq);
        Assert.False(evilRes.Headers.Contains("Access-Control-Allow-Origin"));
    }

    [Fact]
    public async Task Rbac_RoleEscalation_And_Hierarchy_Enforced_OnPostgres()
    {
        var superId = await SeedUserAsync($"pg.super.{Guid.NewGuid():N}@arasta.org.tr", "ArastaTest123", UserType.Admin, AdminRoleIds.SuperAdmin);
        var ownerId = await SeedUserAsync($"pg.owner.{Guid.NewGuid():N}@arasta.org.tr", "ArastaTest123", UserType.Admin, AdminRoleIds.PlatformOwner);
        var targetId = await SeedUserAsync($"pg.target.{Guid.NewGuid():N}@arasta.org.tr", "ArastaTest123", UserType.Customer, null);

        try
        {
            var superToken = await LoginAndGetAccessTokenAsync(await GetUserEmailAsync(superId), "ArastaTest123");
            var ownerToken = await LoginAndGetAccessTokenAsync(await GetUserEmailAsync(ownerId), "ArastaTest123");

            // SuperAdmin cannot assign PlatformOwner -> 403
            var escalateReq = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/admin/users/{targetId}/role")
            {
                Content = JsonContent.Create(new AssignAdminRoleRequest(AdminRoleIds.PlatformOwner, "Yetki yükseltme denemesi"))
            };
            escalateReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", superToken);
            var escalateRes = await _client.SendAsync(escalateReq);
            Assert.Equal(HttpStatusCode.Forbidden, escalateRes.StatusCode);

            // PlatformOwner cannot modify their own role -> 403
            var selfReq = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/admin/users/{ownerId}/role")
            {
                Content = JsonContent.Create(new AssignAdminRoleRequest(AdminRoleIds.SuperAdmin, "Kendi rolünü değiştirme"))
            };
            selfReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", ownerToken);
            var selfRes = await _client.SendAsync(selfReq);
            Assert.Equal(HttpStatusCode.Forbidden, selfRes.StatusCode);

            // PlatformOwner assigns OperationsManager to target -> 200 + AuditLog persisted in Postgres
            var assignReq = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/admin/users/{targetId}/role")
            {
                Content = JsonContent.Create(new AssignAdminRoleRequest(AdminRoleIds.OperationsManager, "Operasyon ekibi ataması"))
            };
            assignReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", ownerToken);
            var assignRes = await _client.SendAsync(assignReq);
            Assert.Equal(HttpStatusCode.OK, assignRes.StatusCode);

            using var scope = _factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
            var auditCount = await db.AuditLogs.CountAsync(a =>
                a.Module == AdminModuleIds.YetkiYonetimi &&
                a.EntityId == targetId.ToString() &&
                a.Result == AuditResult.Success);
            Assert.True(auditCount >= 1);
        }
        finally
        {
            await CleanupUserAsync(targetId);
            await CleanupUserAsync(ownerId);
            await CleanupUserAsync(superId);
        }
    }

    [Fact]
    public async Task PlatformOwnerBootstrapper_CreatesOnce_AndIsIdempotent_OnPostgres()
    {
        var email = $"pg.boot.owner.{Guid.NewGuid():N}@arasta.org.tr";
        Guid? bootstrappedId = null;

        try
        {
            // Without env vars -> returns credentials_not_provided
            Environment.SetEnvironmentVariable("ARASTA_BOOTSTRAP_OWNER_EMAIL", null);
            Environment.SetEnvironmentVariable("ARASTA_BOOTSTRAP_OWNER_PASSWORD", null);
            var skipped = await PlatformOwnerBootstrapper.EnsurePlatformOwnerAsync(_factory.Services);
            Assert.False(skipped.Created);
            Assert.True(skipped.Status is "credentials_not_provided" or "already_exists");

            // With env vars -> creates if none exists, or reports already_exists
            Environment.SetEnvironmentVariable("ARASTA_BOOTSTRAP_OWNER_EMAIL", email);
            Environment.SetEnvironmentVariable("ARASTA_BOOTSTRAP_OWNER_PASSWORD", "BootstrapPass123!");
            Environment.SetEnvironmentVariable("ARASTA_BOOTSTRAP_OWNER_NAME", "İlk Platform Sahibi");

            var first = await PlatformOwnerBootstrapper.EnsurePlatformOwnerAsync(_factory.Services);
            if (first.Created)
            {
                bootstrappedId = first.UserId;
                Assert.Equal("created", first.Status);
                Assert.NotNull(bootstrappedId);
            }

            var second = await PlatformOwnerBootstrapper.EnsurePlatformOwnerAsync(_factory.Services);
            Assert.False(second.Created);
            Assert.Equal("already_exists", second.Status);
        }
        finally
        {
            Environment.SetEnvironmentVariable("ARASTA_BOOTSTRAP_OWNER_EMAIL", null);
            Environment.SetEnvironmentVariable("ARASTA_BOOTSTRAP_OWNER_PASSWORD", null);
            Environment.SetEnvironmentVariable("ARASTA_BOOTSTRAP_OWNER_NAME", null);
            if (bootstrappedId is { } id && id != Guid.Empty)
            {
                await CleanupUserAsync(id);
            }
        }
    }

    private async Task<Guid> SeedUserAsync(
        string email,
        string password,
        UserType userType,
        string? adminRoleId,
        AccountStatus status = AccountStatus.Active,
        bool isActive = true)
    {
        using var scope = _factory.Services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            FullName = "PostgreSQL Test Kullanıcısı",
            UserType = userType,
            AdminRoleId = adminRoleId,
            AccountStatus = status,
            IsActive = isActive,
            EmailConfirmed = true,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        var result = await userManager.CreateAsync(user, password);
        Assert.True(result.Succeeded, string.Join(", ", result.Errors.Select(e => e.Description)));
        return user.Id;
    }

    private async Task<string> GetUserEmailAsync(Guid userId)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
        var user = await db.Users.IgnoreQueryFilters().FirstAsync(u => u.Id == userId);
        return user.Email!;
    }

    private async Task CleanupUserAsync(Guid userId)
    {
        await using var conn = new NpgsqlConnection(RealPostgresApiFactory.GetConnectionString());
        await conn.OpenAsync();
        await using var cmd = new NpgsqlCommand("DELETE FROM identity_users WHERE \"Id\" = @id;", conn);
        cmd.Parameters.AddWithValue("id", userId);
        await cmd.ExecuteNonQueryAsync();
    }

    private async Task<string> LoginAndGetAccessTokenAsync(string email, string password)
    {
        var res = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var payload = await res.Content.ReadFromJsonAsync<AuthTokenResponse>();
        Assert.NotNull(payload);
        return payload!.AccessToken;
    }
}
