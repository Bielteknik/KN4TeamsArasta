using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using Arasta.Application.Account;
using Arasta.Application.Auth;
using Arasta.Domain.Admin;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Arasta.IntegrationTests;

public sealed class CustomerExperienceRealIntegrationTests : IClassFixture<RealPostgresApiFactory>
{
    private readonly RealPostgresApiFactory _factory;
    private readonly HttpClient _client;

    public CustomerExperienceRealIntegrationTests(RealPostgresApiFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task SupportTickets_Reply_Reopen_ClosedRule_IDOR_And_PhoneRules_WorkOnPostgres()
    {
        var runTag = Guid.NewGuid().ToString("N")[..8];
        var cust1Email = $"ce.c1.{runTag}@arasta-test.org.tr";
        var cust2Email = $"ce.c2.{runTag}@arasta-test.org.tr";
        var adminEmail = $"ce.adm.{runTag}@arasta-test.org.tr";

        var cust1Id = await SeedUserAsync(cust1Email, "ArastaTest123", UserType.Customer, phone: null);
        var cust2Id = await SeedUserAsync(cust2Email, "ArastaTest123", UserType.Customer, phone: "05559998877");
        var adminId = await SeedUserAsync(adminEmail, "ArastaTest123", UserType.Admin, phone: "05550001122", adminRole: AdminRoleIds.PlatformOwner);

        try
        {
            // 1. Register without valid phone must fail with 400
            var invalidReg = await _client.PostAsJsonAsync("/api/v1/auth/register", new RegisterRequest(
                $"ce.bad.{runTag}@arasta-test.org.tr", "ArastaTest123", "Test Kullanıcı", "123"));
            Assert.Equal(HttpStatusCode.BadRequest, invalidReg.StatusCode);

            // 2. Existing user with null phone can still read profile and complete phone
            var c1Token = await LoginAsync(cust1Email, "ArastaTest123");
            _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", c1Token);

            var profGet = await _client.GetAsync("/api/v1/account/profile");
            Assert.Equal(HttpStatusCode.OK, profGet.StatusCode);
            var profDto = await profGet.Content.ReadFromJsonAsync<CustomerProfileDto>();
            Assert.NotNull(profDto);
            Assert.False(profDto!.SmsEnabled);

            var badProfPut = await _client.PutAsJsonAsync("/api/v1/account/profile", new UpdateCustomerProfileRequest(
                "Eksik Telefon", "123", "İstanbul", null, null, "", null));
            Assert.Equal(HttpStatusCode.BadRequest, badProfPut.StatusCode);

            var goodProfPut = await _client.PutAsJsonAsync("/api/v1/account/profile", new UpdateCustomerProfileRequest(
                "Tamamlanan Kullanıcı", "05552223344", "İstanbul", null, null, "", null));
            Assert.Equal(HttpStatusCode.OK, goodProfPut.StatusCode);

            // 3. Customer 1 creates support ticket
            var createRes = await _client.PostAsJsonAsync("/api/v1/account/support/tickets", new
            {
                subject = $"Kargo Gecikmesi {runTag}",
                category = "siparis",
                priority = "High",
                message = "Kargom henüz teslim edilmedi."
            });
            Assert.Equal(HttpStatusCode.Created, createRes.StatusCode);
            var createdTicket = await createRes.Content.ReadFromJsonAsync<SupportTicketResult>();
            Assert.NotNull(createdTicket);
            var ticketId = createdTicket!.Id;

            // 4. Customer 2 IDOR check: cannot read, reply, or reopen Customer 1's ticket (403)
            var c2Token = await LoginAsync(cust2Email, "ArastaTest123");
            _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", c2Token);
            Assert.Equal(HttpStatusCode.Forbidden, (await _client.GetAsync($"/api/v1/account/support/tickets/{ticketId}")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await _client.PostAsJsonAsync($"/api/v1/account/support/tickets/{ticketId}/reply", new { body = "Yetkisiz" })).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await _client.PostAsJsonAsync($"/api/v1/account/support/tickets/{ticketId}/reopen", new { body = "Yetkisiz" })).StatusCode);

            // 5. Admin resolves ticket -> Customer 1 receives in_app_only notification
            var adminToken = await LoginAsync(adminEmail, "ArastaTest123");
            _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
            var resolveRes = await _client.PutAsJsonAsync($"/api/v1/admin/support/tickets/{ticketId}", new
            {
                status = "Resolved",
                priority = "High"
            });
            Assert.Equal(HttpStatusCode.OK, resolveRes.StatusCode);

            // 6. Customer 1 cannot reply directly to Resolved ticket (422), must reopen first
            _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", c1Token);
            var replyResolved = await _client.PostAsJsonAsync($"/api/v1/account/support/tickets/{ticketId}/reply", new { body = "Devam ediyor" });
            Assert.Equal(HttpStatusCode.UnprocessableEntity, replyResolved.StatusCode);

            // 7. Customer 1 reopens Resolved ticket and then replies
            var reopenRes = await _client.PostAsJsonAsync($"/api/v1/account/support/tickets/{ticketId}/reopen", new { body = "Sorun devam ediyor" });
            Assert.Equal(HttpStatusCode.OK, reopenRes.StatusCode);
            var reopened = await reopenRes.Content.ReadFromJsonAsync<SupportTicketResult>();
            Assert.Equal("Open", reopened!.Status);

            var replyOpen = await _client.PostAsJsonAsync($"/api/v1/account/support/tickets/{ticketId}/reply", new { body = "Ek bilgi paylaşıyorum." });
            Assert.Equal(HttpStatusCode.OK, replyOpen.StatusCode);

            // 8. Admin closes ticket -> Customer 1 cannot reopen Closed ticket (422)
            _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
            var closeRes = await _client.PutAsJsonAsync($"/api/v1/admin/support/tickets/{ticketId}", new
            {
                status = "Closed",
                priority = "High"
            });
            Assert.Equal(HttpStatusCode.OK, closeRes.StatusCode);

            _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", c1Token);
            var reopenClosed = await _client.PostAsJsonAsync($"/api/v1/account/support/tickets/{ticketId}/reopen", new { body = "Aç" });
            Assert.Equal(HttpStatusCode.UnprocessableEntity, reopenClosed.StatusCode);
        }
        finally
        {
            await CleanupUsersAsync([cust1Id, cust2Id, adminId]);
        }
    }

    private sealed record SupportTicketResult(Guid Id, string TicketNumber, string Status);

    private async Task<string> LoginAsync(string email, string password)
    {
        var res = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        res.EnsureSuccessStatusCode();
        var auth = await res.Content.ReadFromJsonAsync<AuthTokenResponse>();
        return auth!.AccessToken;
    }

    private async Task<Guid> SeedUserAsync(string email, string password, UserType userType, string? phone, string? adminRole = null)
    {
        using var scope = _factory.Services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var existing = await userManager.FindByEmailAsync(email);
        if (existing is not null) return existing.Id;

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            FullName = $"Test {email[..8]}",
            PhoneNumber = phone,
            UserType = userType,
            AccountStatus = AccountStatus.Active,
            IsActive = true,
            EmailConfirmed = true,
            AdminRoleId = adminRole,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        var create = await userManager.CreateAsync(user, password);
        if (!create.Succeeded)
            throw new InvalidOperationException(string.Join("; ", create.Errors.Select(e => e.Description)));

        if (!string.IsNullOrWhiteSpace(adminRole))
        {
            await userManager.AddClaimAsync(user, new Claim("admin_role", adminRole));
        }
        return user.Id;
    }

    private async Task CleanupUsersAsync(Guid[] userIds)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();

        var tickets = await db.SupportTickets.Where(t => userIds.Contains(t.CustomerUserId)).ToListAsync();
        if (tickets.Count > 0)
        {
            var ticketIds = tickets.Select(t => t.Id).ToList();
            var msgs = await db.SupportTicketMessages.Where(m => ticketIds.Contains(m.TicketId)).ToListAsync();
            db.SupportTicketMessages.RemoveRange(msgs);
            db.SupportTickets.RemoveRange(tickets);
        }

        var notifs = await db.UserNotifications.Where(n => userIds.Contains(n.UserId)).ToListAsync();
        db.UserNotifications.RemoveRange(notifs);

        var profiles = await db.CustomerProfiles.Where(p => userIds.Contains(p.UserId)).ToListAsync();
        db.CustomerProfiles.RemoveRange(profiles);

        var tokens = await db.RefreshTokens.Where(r => userIds.Contains(r.UserId)).ToListAsync();
        db.RefreshTokens.RemoveRange(tokens);

        await db.SaveChangesAsync();

        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        foreach (var id in userIds)
        {
            var u = await userManager.FindByIdAsync(id.ToString());
            if (u is not null) await userManager.DeleteAsync(u);
        }
    }
}
