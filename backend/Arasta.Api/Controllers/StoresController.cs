using System.Security.Claims;
using Arasta.Api.Common;
using Arasta.Api.Middleware;
using Arasta.Application.Audit;
using Arasta.Application.Catalog;
using Arasta.Domain.Audit;
using Arasta.Domain.Catalog;
using Arasta.Domain.Common;
using Arasta.Domain.Identity;
using Arasta.Domain.Media;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/stores")]
public sealed class StoresController(
    ArastaDbContext dbContext,
    IAuditLogService auditLogService) : ControllerBase
{
    [HttpGet("me")]
    [Authorize]
    public async Task<IActionResult> GetMyStore(CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Yetkisiz", "Kullanıcı kimliği doğrulanamadı.", "unauthorized");
        }

        var store = await dbContext.Stores.AsNoTracking()
            .Include(s => s.Vendor)
            .FirstOrDefaultAsync(s => s.Vendor.UserId == userId, cancellationToken);

        if (store is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Mağaza bulunamadı", "Henüz bir mağazanız bulunmuyor.", "not-found");
        }

        return Ok(MapDto(store));
    }
    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> GetPublicStores(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? categorySlug = null,
        [FromQuery] string? search = null,
        CancellationToken cancellationToken = default)
    {
        var paged = new PagedQuery(page, pageSize, search);
        var query = dbContext.Stores.AsNoTracking()
            .Include(s => s.Vendor)
            .Include(s => s.PrimaryCategory)
            .Where(s =>
                s.IsPublished &&
                (s.ModerationStatus == ModerationStatus.Approved || s.ModerationStatus == ModerationStatus.Published) &&
                !s.Vendor.IsSuspended &&
                s.OperatingStatus != StoreOperatingStatus.Closed);

        if (!string.IsNullOrWhiteSpace(categorySlug))
        {
            query = query.Where(s => s.PrimaryCategory.Slug == categorySlug);
        }

        if (!string.IsNullOrWhiteSpace(paged.Search))
        {
            var term = paged.Search.Trim().ToLowerInvariant();
            query = query.Where(s =>
                s.StoreName.ToLower().Contains(term) ||
                s.ArtisanName.ToLower().Contains(term) ||
                s.City.ToLower().Contains(term));
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);

        var items = await query
            .OrderByDescending(s => s.FollowerCount)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        return Ok(new PagedResponse<StoreDto>(
            items.Select(MapDto).ToList(),
            paged.NormalizedPage,
            paged.NormalizedPageSize,
            totalCount,
            totalPages));
    }

    [HttpGet("{slugOrId}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetBySlugOrId(string slugOrId, CancellationToken cancellationToken = default)
    {
        var isGuid = Guid.TryParse(slugOrId, out var id);
        var store = await dbContext.Stores.AsNoTracking()
            .Include(s => s.Vendor)
            .FirstOrDefaultAsync(s => isGuid ? s.Id == id : s.Slug == slugOrId, cancellationToken);

        if (store is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Mağaza bulunamadı", $"'{slugOrId}' kimliğine sahip mağaza bulunamadı.", "not-found");
        }

        var isOwner = Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var uid) &&
                      store.Vendor.UserId == uid;
        var isAdmin = string.Equals(User.FindFirstValue("user_type"), "Admin", StringComparison.OrdinalIgnoreCase);

        if (!isOwner && !isAdmin && !store.IsEligibleForSale(store.Vendor.IsSuspended))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Mağaza bulunamadı", "Mağaza yayında değil veya erişime kapalı.", "not-found");
        }

        return Ok(MapDto(store));
    }

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> Create([FromBody] CreateStoreRequest request, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Yetkisiz", "Kullanıcı kimliği doğrulanamadı.", "unauthorized");
        }

        var vendor = await dbContext.Vendors.FirstOrDefaultAsync(v => v.UserId == userId, cancellationToken);
        if (vendor is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Üretici profili gerekli", "Mağaza açmadan önce üretici profilinizi oluşturmalısınız.", "business-rule-violation");
        }

        if (vendor.IsSuspended)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Üretici askıda", "Askıya alınmış üreticiler yeni mağaza açamaz.", "forbidden");
        }

        if (!await dbContext.Categories.AnyAsync(c => c.Id == request.PrimaryCategoryId, cancellationToken))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Kategori bulunamadı", "Seçilen ana kategori bulunamadı.", "not-found");
        }

        var slug = SlugHelper.Normalize(string.IsNullOrWhiteSpace(request.Slug) ? request.StoreName : request.Slug);
        if (string.IsNullOrWhiteSpace(slug) || await dbContext.Stores.AnyAsync(s => s.Slug == slug, cancellationToken))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Geçersiz veya kullanımda slug", "Mağaza slug değeri benzersiz olmalıdır.", "business-rule-violation");
        }

        var store = new Store
        {
            Id = Guid.NewGuid(),
            VendorId = vendor.Id,
            PrimaryCategoryId = request.PrimaryCategoryId,
            Slug = slug,
            Monogram = string.IsNullOrWhiteSpace(request.Monogram)
                ? request.StoreName.Trim()[..Math.Min(2, request.StoreName.Trim().Length)].ToUpperInvariant()
                : request.Monogram.Trim().ToUpperInvariant(),
            StoreName = request.StoreName.Trim(),
            ArtisanName = request.ArtisanName.Trim(),
            Title = request.Title.Trim(),
            City = request.City.Trim(),
            YearsOfCraft = Math.Max(0, request.YearsOfCraft),
            Specialty = request.Specialty.Trim(),
            ShortDescription = request.ShortDescription.Trim(),
            Story = request.Story?.Trim() ?? string.Empty,
            Manifesto = request.Manifesto?.Trim() ?? string.Empty,
            Quote = request.Quote?.Trim() ?? string.Empty,
            LogoUrl = request.LogoUrl?.Trim() ?? string.Empty,
            CoverImageUrl = request.CoverImageUrl?.Trim() ?? string.Empty,
            ContactEmail = request.ContactEmail.Trim().ToLowerInvariant(),
            InstagramHandle = request.InstagramHandle?.Trim(),
            WebsiteUrl = request.WebsiteUrl?.Trim(),
            OperatingStatus = StoreOperatingStatus.Open,
            ModerationStatus = ModerationStatus.PendingReview,
            IsPublished = false,
            DailyProductionCapacity = request.DailyProductionCapacity,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        dbContext.Stores.Add(store);
        await dbContext.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(GetBySlugOrId), new { slugOrId = store.Slug }, MapDto(store));
    }

    [HttpPut("{id:guid}")]
    [Authorize]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateStoreRequest request, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Yetkisiz", "Kullanıcı kimliği doğrulanamadı.", "unauthorized");
        }

        var store = await dbContext.Stores
            .Include(s => s.Vendor)
            .FirstOrDefaultAsync(s => s.Id == id, cancellationToken);

        if (store is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Mağaza bulunamadı", "Güncellenecek mağaza bulunamadı.", "not-found");
        }

        if (store.Vendor.UserId != userId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Sahiplik ihlali", "Yalnızca kendi mağazanızı düzenleyebilirsiniz.", "forbidden");
        }

        if (!Enum.TryParse<StoreOperatingStatus>(request.OperatingStatus, true, out var opStatus))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz çalışma durumu", "Çalışma durumu Open, Vacation veya Closed olmalıdır.", "validation-error");
        }

        var logoAsset = await ResolveValidAssetAsync(request.LogoMediaAssetId, cancellationToken);
        if (request.LogoMediaAssetId.HasValue && logoAsset is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Geçersiz logo medyası", "Seçilen logo medyası bulunamadı veya arşivlenmiş.", "business-rule-violation");
        }

        var coverAsset = await ResolveValidAssetAsync(request.CoverMediaAssetId, cancellationToken);
        if (request.CoverMediaAssetId.HasValue && coverAsset is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Geçersiz kapak medyası", "Seçilen kapak medyası bulunamadı veya arşivlenmiş.", "business-rule-violation");
        }

        store.PrimaryCategoryId = request.PrimaryCategoryId;
        store.StoreName = request.StoreName.Trim();
        store.ArtisanName = request.ArtisanName.Trim();
        store.Title = request.Title.Trim();
        store.City = request.City.Trim();
        store.YearsOfCraft = Math.Max(0, request.YearsOfCraft);
        store.Specialty = request.Specialty.Trim();
        store.ShortDescription = request.ShortDescription.Trim();
        store.Story = request.Story?.Trim() ?? string.Empty;
        store.Manifesto = request.Manifesto?.Trim() ?? string.Empty;
        store.Quote = request.Quote?.Trim() ?? string.Empty;
        store.LogoUrl = !string.IsNullOrWhiteSpace(request.LogoUrl)
            ? request.LogoUrl.Trim()
            : logoAsset is not null
                ? $"/api/v1/public/media/file?key={Uri.EscapeDataString(logoAsset.StorageKey)}"
                : string.Empty;
        store.LogoMediaAssetId = request.LogoMediaAssetId;
        store.CoverImageUrl = !string.IsNullOrWhiteSpace(request.CoverImageUrl)
            ? request.CoverImageUrl.Trim()
            : coverAsset is not null
                ? $"/api/v1/public/media/file?key={Uri.EscapeDataString(coverAsset.StorageKey)}"
                : string.Empty;
        store.CoverMediaAssetId = request.CoverMediaAssetId;
        if (request.GalleryImagesJson is not null) store.GalleryImagesJson = request.GalleryImagesJson;
        store.ContactEmail = request.ContactEmail.Trim().ToLowerInvariant();
        store.SupportPhone = request.SupportPhone?.Trim();
        store.SupportEmail = request.SupportEmail?.Trim().ToLowerInvariant();
        store.StoreAddress = request.StoreAddress?.Trim();
        store.ShippingPolicy = request.ShippingPolicy?.Trim();
        store.InstagramHandle = request.InstagramHandle?.Trim();
        store.WebsiteUrl = request.WebsiteUrl?.Trim();
        if (request.SocialLinksJson is not null) store.SocialLinksJson = request.SocialLinksJson;
        store.SeoTitle = request.SeoTitle?.Trim();
        store.SeoDescription = request.SeoDescription?.Trim();
        store.OperatingStatus = opStatus;
        store.DailyProductionCapacity = request.DailyProductionCapacity;
        store.UpdatedAtUtc = DateTimeOffset.UtcNow;

        await SyncStoreMediaUsagesAsync(store.Id, store.LogoMediaAssetId, store.CoverMediaAssetId, cancellationToken);

        var corrId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                userId, store.ArtisanName, "vendor",
                AdminPermissionActions.Edit, AdminModuleIds.Ureticiler,
                "Store", store.Id.ToString(),
                "Üretici mağaza bilgileri güncellendi",
                null,
                $"{{\"storeName\":\"{store.StoreName}\",\"operatingStatus\":\"{store.OperatingStatus}\"}}",
                corrId, AuditResult.Success, AuditSeverity.Info),
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDto(store));
    }

    private async Task<MediaAsset?> ResolveValidAssetAsync(Guid? id, CancellationToken cancellationToken)
    {
        if (!id.HasValue) return null;
        var asset = await dbContext.MediaAssets.FirstOrDefaultAsync(a => a.Id == id.Value, cancellationToken);
        if (asset is null || asset.Status == MediaAssetStatus.Archived) return null;
        return asset;
    }

    private async Task SyncStoreMediaUsagesAsync(
        Guid storeId,
        Guid? logoAssetId,
        Guid? coverAssetId,
        CancellationToken cancellationToken)
    {
        var existing = await dbContext.MediaUsages
            .Where(u =>
                (u.TargetType == MediaUsageTargetType.StoreLogo || u.TargetType == MediaUsageTargetType.StoreCover) &&
                u.TargetId == storeId)
            .ToListAsync(cancellationToken);
        dbContext.MediaUsages.RemoveRange(existing);

        var now = DateTimeOffset.UtcNow;
        if (logoAssetId.HasValue)
        {
            dbContext.MediaUsages.Add(new MediaUsage
            {
                Id = Guid.NewGuid(),
                MediaAssetId = logoAssetId.Value,
                TargetType = MediaUsageTargetType.StoreLogo,
                TargetId = storeId,
                FieldName = "logo",
                CreatedAtUtc = now
            });
        }
        if (coverAssetId.HasValue)
        {
            dbContext.MediaUsages.Add(new MediaUsage
            {
                Id = Guid.NewGuid(),
                MediaAssetId = coverAssetId.Value,
                TargetType = MediaUsageTargetType.StoreCover,
                TargetId = storeId,
                FieldName = "coverImage",
                CreatedAtUtc = now
            });
        }
    }

    internal static StoreDto MapDto(Store s) => new(
        s.Id, s.VendorId, s.PrimaryCategoryId, s.Slug, s.Monogram, s.StoreName,
        s.ArtisanName, s.Title, s.City, s.YearsOfCraft, s.Specialty,
        s.ShortDescription, s.Story, s.Manifesto, s.Quote, s.LogoUrl,
        s.CoverImageUrl, s.ContactEmail, s.InstagramHandle, s.WebsiteUrl,
        s.OperatingStatus.ToString(), s.ModerationStatus.ToString(), s.IsPublished,
        s.RejectionReason, s.FollowerCount, s.CompletedOrders, s.DailyProductionCapacity,
        s.CreatedAtUtc, s.UpdatedAtUtc,
        s.LogoMediaAssetId, s.CoverMediaAssetId, s.GalleryImagesJson,
        s.SupportPhone, s.SupportEmail, s.StoreAddress, s.ShippingPolicy,
        s.SocialLinksJson, s.SeoTitle, s.SeoDescription);
}
