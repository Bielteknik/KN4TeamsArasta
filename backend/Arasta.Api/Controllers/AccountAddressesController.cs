using System.Security.Claims;
using Arasta.Api.Common;
using Arasta.Application.Account;
using Arasta.Domain.Account;
using Arasta.Domain.Common;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/account/addresses")]
[Authorize]
public sealed class AccountAddressesController(ArastaDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List(CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var addresses = await dbContext.CustomerAddresses
            .AsNoTracking()
            .Where(a => a.UserId == userId)
            .OrderByDescending(a => a.IsDefaultShipping)
            .ThenByDescending(a => a.UpdatedAtUtc)
            .ToListAsync(cancellationToken);

        return Ok(addresses.Select(MapDto).ToList());
    }

    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] UpsertCustomerAddressRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var (ok, err) = AccountRules.ValidateAddress(
            request.Title, request.RecipientName, request.Phone,
            request.City, request.District, request.Neighborhood, request.AddressLine);
        if (!ok)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz adres", err ?? "Adres bilgileri eksik veya hatalı.", "validation-error");
        }

        var existing = await dbContext.CustomerAddresses
            .Where(a => a.UserId == userId)
            .ToListAsync(cancellationToken);

        var now = DateTimeOffset.UtcNow;
        var entity = new CustomerAddressRecord
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            Title = request.Title.Trim(),
            RecipientName = request.RecipientName.Trim(),
            Phone = request.Phone.Trim(),
            City = request.City.Trim(),
            District = request.District.Trim(),
            Neighborhood = request.Neighborhood.Trim(),
            AddressLine = request.AddressLine.Trim(),
            PostalCode = request.PostalCode?.Trim() ?? string.Empty,
            AddressType = string.Equals(request.AddressType, "corporate", StringComparison.OrdinalIgnoreCase)
                ? "corporate"
                : "individual",
            CompanyName = request.CompanyName?.Trim(),
            TaxOrIdNumber = request.TaxOrIdNumber?.Trim(),
            TaxOffice = request.TaxOffice?.Trim(),
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        dbContext.CustomerAddresses.Add(entity);
        existing.Add(entity);
        AccountRules.ApplyDefaultAddressFlags(existing, entity, request.IsDefaultShipping, request.IsDefaultBilling);

        await dbContext.SaveChangesAsync(cancellationToken);
        return CreatedAtAction(nameof(List), MapDto(entity));
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(
        Guid id,
        [FromBody] UpsertCustomerAddressRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var address = await dbContext.CustomerAddresses
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        if (address is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Adres bulunamadı", $"'{id}' kimliğine sahip adres bulunamadı.", "not-found");
        }

        if (address.UserId != userId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Erişim reddedildi", "Başka bir kullanıcının adresini düzenleyemezsiniz.", "forbidden");
        }

        if (request.RowVersion.HasValue && request.RowVersion.Value != address.RowVersion)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 409, ApiErrorCodes.ConcurrencyConflict,
                "Eşzamanlılık çakışması", "Adres kaydı güncellenmiş; lütfen yeniden yükleyin.", "concurrency-conflict");
        }

        var (ok, err) = AccountRules.ValidateAddress(
            request.Title, request.RecipientName, request.Phone,
            request.City, request.District, request.Neighborhood, request.AddressLine);
        if (!ok)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz adres", err ?? "Adres bilgileri eksik veya hatalı.", "validation-error");
        }

        var allMine = await dbContext.CustomerAddresses
            .Where(a => a.UserId == userId)
            .ToListAsync(cancellationToken);

        address.Title = request.Title.Trim();
        address.RecipientName = request.RecipientName.Trim();
        address.Phone = request.Phone.Trim();
        address.City = request.City.Trim();
        address.District = request.District.Trim();
        address.Neighborhood = request.Neighborhood.Trim();
        address.AddressLine = request.AddressLine.Trim();
        address.PostalCode = request.PostalCode?.Trim() ?? string.Empty;
        address.AddressType = string.Equals(request.AddressType, "corporate", StringComparison.OrdinalIgnoreCase)
            ? "corporate"
            : "individual";
        address.CompanyName = request.CompanyName?.Trim();
        address.TaxOrIdNumber = request.TaxOrIdNumber?.Trim();
        address.TaxOffice = request.TaxOffice?.Trim();
        address.UpdatedAtUtc = DateTimeOffset.UtcNow;

        AccountRules.ApplyDefaultAddressFlags(allMine, address, request.IsDefaultShipping, request.IsDefaultBilling);
        await dbContext.SaveChangesAsync(cancellationToken);

        return Ok(MapDto(address));
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var address = await dbContext.CustomerAddresses
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        if (address is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Adres bulunamadı", $"'{id}' kimliğine sahip adres bulunamadı.", "not-found");
        }

        if (address.UserId != userId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Erişim reddedildi", "Başka bir kullanıcının adresini silemezsiniz.", "forbidden");
        }

        dbContext.CustomerAddresses.Remove(address);
        var remaining = await dbContext.CustomerAddresses
            .Where(a => a.UserId == userId && a.Id != id)
            .ToListAsync(cancellationToken);

        AccountRules.ReassignDefaultsAfterDelete(remaining);
        await dbContext.SaveChangesAsync(cancellationToken);

        return NoContent();
    }

    private bool TryGetUserId(out Guid userId)
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        return Guid.TryParse(raw, out userId);
    }

    private static CustomerAddressDto MapDto(CustomerAddressRecord a) => new(
        a.Id, a.Title, a.RecipientName, a.Phone, a.City, a.District, a.Neighborhood,
        a.AddressLine, a.PostalCode, a.IsDefaultShipping, a.IsDefaultBilling,
        a.AddressType, a.CompanyName, a.TaxOrIdNumber, a.TaxOffice, a.UpdatedAtUtc, a.RowVersion);
}
