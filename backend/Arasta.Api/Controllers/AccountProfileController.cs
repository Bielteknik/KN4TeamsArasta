using System.Security.Claims;
using Arasta.Api.Common;
using Arasta.Application.Account;
using Arasta.Domain.Account;
using Arasta.Domain.Common;
using Arasta.Infrastructure.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/account")]
[Authorize]
public sealed class AccountProfileController(
    ArastaDbContext dbContext,
    UserManager<ApplicationUser> userManager) : ControllerBase
{
    [HttpGet("profile")]
    public async Task<IActionResult> GetProfile(CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
            return Unauthorized();

        var profile = await dbContext.CustomerProfiles
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (profile is null)
        {
            profile = new CustomerProfileRecord { UserId = userId };
            dbContext.CustomerProfiles.Add(profile);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return Ok(MapDto(user, profile));
    }

    [HttpPut("profile")]
    public async Task<IActionResult> UpdateProfile(
        [FromBody] UpdateCustomerProfileRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        if (string.IsNullOrWhiteSpace(request.FullName))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Ad soyad zorunlu", "Ad soyad alanı boş olamaz.", "validation-error");
        }

        if (!AccountRules.IsValidTurkishPhone(request.Phone))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz telefon numarası", "Teslimat ve iletişim için geçerli bir telefon numarası (ör. 05XX XXX XX XX) zorunludur.", "validation-error");
        }

        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
            return Unauthorized();

        user.FullName = request.FullName.Trim();
        user.PhoneNumber = request.Phone?.Trim();
        user.UpdatedAtUtc = DateTimeOffset.UtcNow;
        var userRes = await userManager.UpdateAsync(user);
        if (!userRes.Succeeded)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Profil güncellenemedi", string.Join("; ", userRes.Errors.Select(e => e.Description)), "validation-error");
        }

        var profile = await dbContext.CustomerProfiles
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);
        if (profile is null)
        {
            profile = new CustomerProfileRecord { UserId = userId };
            dbContext.CustomerProfiles.Add(profile);
        }

        profile.City = request.City?.Trim() ?? string.Empty;
        profile.BirthDate = request.BirthDate?.Trim();
        profile.AvatarUrl = request.AvatarUrl?.Trim();
        profile.BioNote = request.BioNote?.Trim() ?? string.Empty;
        if (!string.IsNullOrWhiteSpace(request.CraftInterestsJson))
        {
            profile.CraftInterestsJson = request.CraftInterestsJson.Trim();
        }
        profile.UpdatedAtUtc = DateTimeOffset.UtcNow;

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDto(user, profile));
    }

    [HttpPut("preferences")]
    public async Task<IActionResult> UpdatePreferences(
        [FromBody] AccountPreferencesDto request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
            return Unauthorized();

        var profile = await dbContext.CustomerProfiles
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);
        if (profile is null)
        {
            profile = new CustomerProfileRecord { UserId = userId };
            dbContext.CustomerProfiles.Add(profile);
        }

        profile.OrderUpdates = request.OrderUpdates;
        profile.EditorialNewsletter = request.EditorialNewsletter;
        profile.WorkshopInvites = request.WorkshopInvites;
        profile.MessageAlerts = request.MessageAlerts;
        profile.CampaignEmails = request.CampaignEmails;
        profile.FollowedStoreAnnouncements = request.FollowedStoreAnnouncements;
        profile.AllowArtisanDirectContact = request.AllowArtisanDirectContact;
        profile.UpdatedAtUtc = DateTimeOffset.UtcNow;

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDto(user, profile));
    }

    private bool TryGetUserId(out Guid userId)
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        return Guid.TryParse(raw, out userId);
    }

    private static CustomerProfileDto MapDto(ApplicationUser user, CustomerProfileRecord profile) => new(
        user.Id,
        user.FullName,
        user.Email ?? string.Empty,
        user.PhoneNumber,
        user.EmailConfirmed,
        user.SmsEnabled,
        profile.City,
        profile.BirthDate,
        profile.AvatarUrl,
        profile.BioNote,
        profile.CraftInterestsJson,
        user.CreatedAtUtc,
        new AccountPreferencesDto(
            profile.OrderUpdates,
            profile.EditorialNewsletter,
            profile.WorkshopInvites,
            profile.MessageAlerts,
            profile.CampaignEmails,
            profile.FollowedStoreAnnouncements,
            profile.AllowArtisanDirectContact));
}
