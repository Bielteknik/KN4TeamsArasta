using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Arasta.Api.Common;
using Arasta.Application.Commerce;
using Arasta.Domain.Catalog;
using Arasta.Domain.Commerce;
using Arasta.Domain.Common;
using Arasta.Infrastructure.Commerce;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/cart")]
public sealed class CartController(
    ArastaDbContext dbContext,
    CartPricingLoader pricingLoader) : ControllerBase
{
    public const string GuestTokenHeader = "X-Cart-Guest-Token";

    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> GetCart(CancellationToken cancellationToken)
    {
        var (cart, issuedToken) = await GetOrCreateCartAsync(createIfMissing: false, cancellationToken);
        if (cart is null)
        {
            return Ok(new CartDto(
                Guid.Empty, "TRY", null, 0, 0, 0, 0, false, null, []));
        }

        var (pricing, _) = await pricingLoader.BuildPricingAsync(cart, null, cancellationToken);
        return Ok(CartPricingLoader.MapDto(cart.Id, pricing, issuedToken));
    }

    [HttpPost("items")]
    [AllowAnonymous]
    public async Task<IActionResult> AddItem(
        [FromBody] AddCartItemRequest request,
        CancellationToken cancellationToken)
    {
        if (request.Quantity <= 0)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz miktar", "Sepete eklenecek miktar 1 veya daha büyük olmalıdır.", "validation-error");
        }

        var product = await dbContext.Products
            .Include(p => p.Store).ThenInclude(s => s.Vendor)
            .Include(p => p.Variants)
            .Include(p => p.Stocks)
            .FirstOrDefaultAsync(p => p.Id == request.ProductId, cancellationToken);

        if (product is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Ürün bulunamadı", "Sepete eklenmek istenen ürün bulunamadı.", "not-found");
        }

        if (!product.IsPublished || product.ModerationStatus != ModerationStatus.Published ||
            !product.Store.IsEligibleForSale(product.Store.Vendor.IsSuspended))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Ürün satışa kapalı", "Bu ürün veya mağaza şu anda satışa açık değil.", "business-rule-violation");
        }

        if (request.VariantId is { } vid)
        {
            var variant = product.Variants.FirstOrDefault(v => v.Id == vid && v.IsActive);
            if (variant is null)
            {
                return ApiProblemDetailsHelper.Create(
                    HttpContext, 400, ApiErrorCodes.ValidationError,
                    "Geçersiz varyant", "Seçilen ürün varyantı bulunamadı veya aktif değil.", "validation-error");
            }
        }
        else if (product.Variants.Any(v => v.IsActive))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Varyant seçimi zorunlu", "Bu ürün için aktif bir varyant seçilmelidir.", "validation-error");
        }

        var (cart, issuedToken) = await GetOrCreateCartAsync(createIfMissing: true, cancellationToken);
        var existing = cart!.Items.FirstOrDefault(i =>
            i.ProductId == request.ProductId && i.VariantId == request.VariantId);

        var targetQty = (existing?.Quantity ?? 0) + request.Quantity;
        if (product.StockPolicy == StockPolicy.TrackInventory)
        {
            var available = product.Stocks.FirstOrDefault(s => s.VariantId == request.VariantId)?.QuantityOnHand ?? 0;
            if (available < targetQty)
            {
                return ApiProblemDetailsHelper.Create(
                    HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                    "Yetersiz stok", $"Stokta yalnızca {available} adet mevcut.", "business-rule-violation");
            }
        }

        if (existing is not null)
        {
            existing.Quantity = targetQty;
            if (!string.IsNullOrWhiteSpace(request.CustomNote))
                existing.CustomNote = request.CustomNote.Trim();
            existing.UpdatedAtUtc = DateTimeOffset.UtcNow;
        }
        else
        {
            dbContext.CartItems.Add(new CartItem
            {
                Id = Guid.NewGuid(),
                CartId = cart.Id,
                ProductId = product.Id,
                VariantId = request.VariantId,
                StoreId = product.StoreId,
                Quantity = request.Quantity,
                CustomNote = request.CustomNote?.Trim(),
                CustomOrderDetailsJson = request.CustomOrderDetailsJson,
                AddedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            });
        }

        cart.UpdatedAtUtc = DateTimeOffset.UtcNow;
        await dbContext.SaveChangesAsync(cancellationToken);

        var reloaded = await dbContext.Carts.Include(c => c.Items).FirstAsync(c => c.Id == cart.Id, cancellationToken);
        var (pricing, _) = await pricingLoader.BuildPricingAsync(reloaded, null, cancellationToken);
        return Ok(CartPricingLoader.MapDto(reloaded.Id, pricing, issuedToken));
    }

    [HttpPatch("items/{itemId:guid}")]
    [AllowAnonymous]
    public async Task<IActionResult> UpdateItem(
        Guid itemId,
        [FromBody] UpdateCartItemRequest request,
        CancellationToken cancellationToken)
    {
        if (request.Quantity <= 0)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz miktar", "Miktar 1 veya daha büyük olmalıdır.", "validation-error");
        }

        var (cart, issuedToken) = await GetOrCreateCartAsync(createIfMissing: false, cancellationToken);
        if (cart is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Sepet bulunamadı", "Aktif sepet bulunamadı.", "not-found");
        }

        var item = cart.Items.FirstOrDefault(i => i.Id == itemId);
        if (item is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Sepet kalemi bulunamadı", "Güncellenecek sepet kalemi bulunamadı.", "not-found");
        }

        var product = await dbContext.Products
            .Include(p => p.Stocks)
            .FirstOrDefaultAsync(p => p.Id == item.ProductId, cancellationToken);

        if (product is not null && product.StockPolicy == StockPolicy.TrackInventory)
        {
            var available = product.Stocks.FirstOrDefault(s => s.VariantId == item.VariantId)?.QuantityOnHand ?? 0;
            if (available < request.Quantity)
            {
                return ApiProblemDetailsHelper.Create(
                    HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                    "Yetersiz stok", $"Stokta yalnızca {available} adet mevcut.", "business-rule-violation");
            }
        }

        item.Quantity = request.Quantity;
        if (request.CustomNote is not null)
            item.CustomNote = request.CustomNote.Trim();
        item.UpdatedAtUtc = DateTimeOffset.UtcNow;
        cart.UpdatedAtUtc = DateTimeOffset.UtcNow;

        await dbContext.SaveChangesAsync(cancellationToken);
        var (pricing, _) = await pricingLoader.BuildPricingAsync(cart, null, cancellationToken);
        return Ok(CartPricingLoader.MapDto(cart.Id, pricing, issuedToken));
    }

    [HttpDelete("items/{itemId:guid}")]
    [AllowAnonymous]
    public async Task<IActionResult> RemoveItem(Guid itemId, CancellationToken cancellationToken)
    {
        var (cart, issuedToken) = await GetOrCreateCartAsync(createIfMissing: false, cancellationToken);
        if (cart is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Sepet bulunamadı", "Aktif sepet bulunamadı.", "not-found");
        }

        var item = cart.Items.FirstOrDefault(i => i.Id == itemId);
        if (item is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Sepet kalemi bulunamadı", "Silinecek sepet kalemi bulunamadı.", "not-found");
        }

        dbContext.CartItems.Remove(item);
        cart.UpdatedAtUtc = DateTimeOffset.UtcNow;
        await dbContext.SaveChangesAsync(cancellationToken);

        var (pricing, _) = await pricingLoader.BuildPricingAsync(cart, null, cancellationToken);
        return Ok(CartPricingLoader.MapDto(cart.Id, pricing, issuedToken));
    }

    [HttpDelete]
    [AllowAnonymous]
    public async Task<IActionResult> ClearCart(CancellationToken cancellationToken)
    {
        var (cart, _) = await GetOrCreateCartAsync(createIfMissing: false, cancellationToken);
        if (cart is not null && cart.Items.Count > 0)
        {
            dbContext.CartItems.RemoveRange(cart.Items);
            cart.DiscountCode = null;
            cart.UpdatedAtUtc = DateTimeOffset.UtcNow;
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return NoContent();
    }

    [HttpPost("coupon")]
    [AllowAnonymous]
    public async Task<IActionResult> ApplyCoupon(
        [FromBody] ApplyCartCouponRequest request,
        CancellationToken cancellationToken)
    {
        var (cart, issuedToken) = await GetOrCreateCartAsync(createIfMissing: true, cancellationToken);
        cart!.DiscountCode = string.IsNullOrWhiteSpace(request.DiscountCode)
            ? null
            : request.DiscountCode.Trim().ToUpperInvariant();
        cart.UpdatedAtUtc = DateTimeOffset.UtcNow;
        await dbContext.SaveChangesAsync(cancellationToken);

        var (pricing, _) = await pricingLoader.BuildPricingAsync(cart, null, cancellationToken);
        return Ok(CartPricingLoader.MapDto(cart.Id, pricing, issuedToken));
    }

    [HttpPost("merge")]
    [Authorize]
    public async Task<IActionResult> MergeGuestCart(
        [FromBody] MergeGuestCartRequest request,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Yetkisiz", "Kullanıcı kimliği doğrulanamadı.", "unauthorized");
        }

        if (string.IsNullOrWhiteSpace(request.GuestToken))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Misafir token zorunlu", "Birleştirilecek misafir sepet anahtarı gereklidir.", "validation-error");
        }

        var tokenHash = HashToken(request.GuestToken.Trim());
        var guestCart = await dbContext.Carts
            .Include(c => c.Items)
            .FirstOrDefaultAsync(c => c.GuestTokenHash == tokenHash && c.CustomerUserId == null, cancellationToken);

        var userCart = await dbContext.Carts
            .Include(c => c.Items)
            .FirstOrDefaultAsync(c => c.CustomerUserId == userId, cancellationToken);

        if (guestCart is null)
        {
            if (userCart is null)
                return Ok(new CartDto(Guid.Empty, "TRY", null, 0, 0, 0, 0, false, null, []));

            var (existingPricing, _) = await pricingLoader.BuildPricingAsync(userCart, null, cancellationToken);
            return Ok(CartPricingLoader.MapDto(userCart.Id, existingPricing));
        }

        if (userCart is null)
        {
            guestCart.CustomerUserId = userId;
            guestCart.GuestTokenHash = null;
            guestCart.UpdatedAtUtc = DateTimeOffset.UtcNow;
            await dbContext.SaveChangesAsync(cancellationToken);

            var (p1, _) = await pricingLoader.BuildPricingAsync(guestCart, null, cancellationToken);
            return Ok(CartPricingLoader.MapDto(guestCart.Id, p1));
        }

        foreach (var gItem in guestCart.Items.ToList())
        {
            var match = userCart.Items.FirstOrDefault(u =>
                u.ProductId == gItem.ProductId && u.VariantId == gItem.VariantId);
            if (match is not null)
            {
                match.Quantity += gItem.Quantity;
                match.UpdatedAtUtc = DateTimeOffset.UtcNow;
            }
            else
            {
                dbContext.CartItems.Add(new CartItem
                {
                    Id = Guid.NewGuid(),
                    CartId = userCart.Id,
                    ProductId = gItem.ProductId,
                    VariantId = gItem.VariantId,
                    StoreId = gItem.StoreId,
                    Quantity = gItem.Quantity,
                    CustomNote = gItem.CustomNote,
                    CustomOrderDetailsJson = gItem.CustomOrderDetailsJson,
                    AddedAtUtc = DateTimeOffset.UtcNow,
                    UpdatedAtUtc = DateTimeOffset.UtcNow
                });
            }
        }

        if (string.IsNullOrWhiteSpace(userCart.DiscountCode) && !string.IsNullOrWhiteSpace(guestCart.DiscountCode))
            userCart.DiscountCode = guestCart.DiscountCode;

        userCart.UpdatedAtUtc = DateTimeOffset.UtcNow;
        dbContext.Carts.Remove(guestCart);
        await dbContext.SaveChangesAsync(cancellationToken);

        var reloaded = await dbContext.Carts.Include(c => c.Items).FirstAsync(c => c.Id == userCart.Id, cancellationToken);
        var (mergedPricing, _) = await pricingLoader.BuildPricingAsync(reloaded, null, cancellationToken);
        return Ok(CartPricingLoader.MapDto(reloaded.Id, mergedPricing));
    }

    private async Task<(Cart? Cart, string? IssuedToken)> GetOrCreateCartAsync(
        bool createIfMissing,
        CancellationToken cancellationToken)
    {
        if (Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            var userCart = await dbContext.Carts
                .Include(c => c.Items)
                .FirstOrDefaultAsync(c => c.CustomerUserId == userId, cancellationToken);

            if (userCart is not null || !createIfMissing)
                return (userCart, null);

            var created = new Cart
            {
                Id = Guid.NewGuid(),
                CustomerUserId = userId,
                Currency = "TRY",
                CreatedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow,
                ExpiresAtUtc = DateTimeOffset.UtcNow.AddDays(30)
            };
            dbContext.Carts.Add(created);
            await dbContext.SaveChangesAsync(cancellationToken);
            return (created, null);
        }

        var rawGuestToken = Request.Headers[GuestTokenHeader].FirstOrDefault()?.Trim();
        if (!string.IsNullOrWhiteSpace(rawGuestToken))
        {
            var hash = HashToken(rawGuestToken);
            var guestCart = await dbContext.Carts
                .Include(c => c.Items)
                .FirstOrDefaultAsync(c => c.GuestTokenHash == hash && c.CustomerUserId == null, cancellationToken);

            if (guestCart is not null || !createIfMissing)
                return (guestCart, null);

            var created = new Cart
            {
                Id = Guid.NewGuid(),
                GuestTokenHash = hash,
                Currency = "TRY",
                CreatedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow,
                ExpiresAtUtc = DateTimeOffset.UtcNow.AddDays(30)
            };
            dbContext.Carts.Add(created);
            await dbContext.SaveChangesAsync(cancellationToken);
            return (created, null);
        }

        if (!createIfMissing)
            return (null, null);

        var newToken = Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant();
        var newCart = new Cart
        {
            Id = Guid.NewGuid(),
            GuestTokenHash = HashToken(newToken),
            Currency = "TRY",
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow,
            ExpiresAtUtc = DateTimeOffset.UtcNow.AddDays(30)
        };
        dbContext.Carts.Add(newCart);
        await dbContext.SaveChangesAsync(cancellationToken);
        return (newCart, newToken);
    }

    internal static string HashToken(string rawToken)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(rawToken));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }
}
