using System.Security.Claims;
using Arasta.Api.Common;
using Arasta.Application.Account;
using Arasta.Domain.Account;
using Arasta.Domain.Catalog;
using Arasta.Domain.Common;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/account/favorites")]
[Authorize]
public sealed class AccountFavoritesController(ArastaDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List(CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var favorites = await dbContext.CustomerFavorites
            .AsNoTracking()
            .Where(f => f.UserId == userId)
            .OrderByDescending(f => f.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var productIds = favorites.Select(f => f.ProductId).Distinct().ToList();
        var products = productIds.Count == 0
            ? new Dictionary<Guid, Product>()
            : await dbContext.Products
                .AsNoTracking()
                .IgnoreQueryFilters()
                .Include(p => p.Images)
                .Where(p => productIds.Contains(p.Id))
                .ToDictionaryAsync(p => p.Id, cancellationToken);

        var items = favorites.Select(f =>
        {
            if (!products.TryGetValue(f.ProductId, out var p) || p.DeletedAtUtc is not null)
            {
                return new CustomerFavoriteDto(
                    f.Id, f.ProductId, "Kaldırılmış Ürün", string.Empty,
                    0, null, null, false, "Bu ürün katalogdan kaldırılmış.", f.CreatedAtUtc);
            }

            var isAvailable = p.IsPublished && p.ModerationStatus == ModerationStatus.Published;
            var primaryImg = p.Images.OrderByDescending(i => i.IsPrimary).ThenBy(i => i.DisplayOrder).FirstOrDefault()?.Url;

            return new CustomerFavoriteDto(
                f.Id,
                p.Id,
                p.Title,
                p.Slug,
                p.PriceKurus,
                p.DiscountedPriceKurus,
                primaryImg,
                isAvailable,
                isAvailable ? "Satışta" : "Ürün şu an yayında değil.",
                f.CreatedAtUtc);
        }).ToList();

        return Ok(items);
    }

    [HttpPost("{productId:guid}")]
    public async Task<IActionResult> Add(Guid productId, CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var product = await dbContext.Products
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == productId && p.IsPublished && p.ModerationStatus == ModerationStatus.Published, cancellationToken);

        if (product is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Ürün bulunamadı", "Favorilere eklenecek yayında ürün bulunamadı.", "not-found");
        }

        var existing = await dbContext.CustomerFavorites
            .FirstOrDefaultAsync(f => f.UserId == userId && f.ProductId == productId, cancellationToken);

        if (existing is not null)
        {
            return Ok(new { id = existing.Id, productId, addedAtUtc = existing.CreatedAtUtc });
        }

        var fav = new CustomerFavorite
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            ProductId = productId,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };
        dbContext.CustomerFavorites.Add(fav);
        await dbContext.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(List), new { id = fav.Id, productId, addedAtUtc = fav.CreatedAtUtc });
    }

    [HttpDelete("{productId:guid}")]
    public async Task<IActionResult> Remove(Guid productId, CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var existing = await dbContext.CustomerFavorites
            .FirstOrDefaultAsync(f => f.UserId == userId && f.ProductId == productId, cancellationToken);

        if (existing is not null)
        {
            dbContext.CustomerFavorites.Remove(existing);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return NoContent();
    }

    private bool TryGetUserId(out Guid userId)
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        return Guid.TryParse(raw, out userId);
    }
}
