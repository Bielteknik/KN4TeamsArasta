using System.Security.Claims;
using Arasta.Api.Common;
using Arasta.Application.Catalog;
using Arasta.Domain.Catalog;
using Arasta.Domain.Common;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/vendors")]
[Authorize]
public sealed class VendorsController(
    ArastaDbContext dbContext,
    UserManager<ApplicationUser> userManager) : ControllerBase
{
    [HttpGet("me")]
    public async Task<IActionResult> GetMyVendorProfile(CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Yetkisiz", "Kullanıcı kimliği doğrulanamadı.", "unauthorized");
        }

        var vendor = await dbContext.Vendors.AsNoTracking()
            .FirstOrDefaultAsync(v => v.UserId == userId, cancellationToken);

        if (vendor is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Üretici profili bulunamadı", "Henüz bir üretici profiliniz bulunmuyor.", "not-found");
        }

        return Ok(MapDto(vendor));
    }

    [HttpPut("me")]
    public async Task<IActionResult> UpsertMyVendorProfile(
        [FromBody] UpsertVendorRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Yetkisiz", "Kullanıcı kimliği doğrulanamadı.", "unauthorized");
        }

        if (string.IsNullOrWhiteSpace(request.DisplayName) ||
            string.IsNullOrWhiteSpace(request.ContactEmail) ||
            string.IsNullOrWhiteSpace(request.City))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Eksik üretici bilgisi", "Görünen ad, iletişim e-postası ve şehir zorunludur.", "validation-error");
        }

        var vendor = await dbContext.Vendors.FirstOrDefaultAsync(v => v.UserId == userId, cancellationToken);
        if (vendor is null)
        {
            vendor = new Vendor
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                DisplayName = request.DisplayName.Trim(),
                Bio = request.Bio?.Trim() ?? string.Empty,
                ContactEmail = request.ContactEmail.Trim().ToLowerInvariant(),
                Phone = request.Phone?.Trim(),
                City = request.City.Trim(),
                TaxNumberMasked = request.TaxNumberMasked?.Trim() ?? string.Empty,
                IsVerified = false,
                IsSuspended = false,
                CreatedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            };
            dbContext.Vendors.Add(vendor);

            var user = await userManager.FindByIdAsync(userId.ToString());
            if (user is not null && user.UserType == UserType.Customer)
            {
                user.UserType = UserType.Vendor;
                user.UpdatedAtUtc = DateTimeOffset.UtcNow;
                await userManager.UpdateAsync(user);
            }
        }
        else
        {
            vendor.DisplayName = request.DisplayName.Trim();
            vendor.Bio = request.Bio?.Trim() ?? string.Empty;
            vendor.ContactEmail = request.ContactEmail.Trim().ToLowerInvariant();
            vendor.Phone = request.Phone?.Trim();
            vendor.City = request.City.Trim();
            if (!string.IsNullOrWhiteSpace(request.TaxNumberMasked))
            {
                vendor.TaxNumberMasked = request.TaxNumberMasked.Trim();
            }
            vendor.UpdatedAtUtc = DateTimeOffset.UtcNow;
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDto(vendor));
    }

    private bool TryGetCurrentUserId(out Guid userId)
        => Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out userId);

    private static VendorDto MapDto(Vendor v) => new(
        v.Id, v.UserId, v.DisplayName, v.Bio, v.ContactEmail, v.Phone,
        v.City, v.TaxNumberMasked, v.IsVerified, v.IsSuspended, v.CreatedAtUtc);
}
