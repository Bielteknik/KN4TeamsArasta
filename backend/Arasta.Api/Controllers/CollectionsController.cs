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
[Route("api/v1/catalog/collections")]
public sealed class CollectionsController(
    ArastaDbContext dbContext,
    IAuditLogService auditLogService) : ControllerBase
{
    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> GetAll(
        [FromQuery] bool? featuredHome = null,
        [FromQuery] bool includeUnpublished = false,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Collections
            .AsNoTracking()
            .Include(c => c.CollectionProducts)
            .ThenInclude(cp => cp.Product)
            .AsQueryable();

        if (!includeUnpublished)
        {
            query = query.Where(c => c.IsActive && c.IsPublished);
        }

        if (featuredHome is true)
        {
            query = query.Where(c => c.IsFeaturedHome);
        }

        var items = await query
            .OrderBy(c => c.DisplayOrder)
            .ThenBy(c => c.Title)
            .ToListAsync(cancellationToken);

        return Ok(items.Select(MapDto).ToList());
    }

    [HttpGet("{slugOrId}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetBySlugOrId(string slugOrId, CancellationToken cancellationToken = default)
    {
        var isGuid = Guid.TryParse(slugOrId, out var id);
        var col = await dbContext.Collections
            .AsNoTracking()
            .Include(c => c.CollectionProducts)
            .ThenInclude(cp => cp.Product)
            .FirstOrDefaultAsync(c => isGuid ? c.Id == id : c.Slug == slugOrId, cancellationToken);

        if (col is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Koleksiyon bulunamadı", $"'{slugOrId}' koleksiyonu bulunamadı.", "not-found");
        }

        var isAdmin = string.Equals(User.FindFirstValue("user_type"), "Admin", StringComparison.OrdinalIgnoreCase);
        if (!isAdmin && (!col.IsActive || !col.IsPublished))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Koleksiyon bulunamadı", $"'{slugOrId}' koleksiyonu yayında değil veya erişime kapalı.", "not-found");
        }

        return Ok(MapDto(col));
    }

    [HttpPost]
    [Authorize(Policy = "Arasta.Permission.carsi-koleksiyonlar.create")]
    public async Task<IActionResult> Create([FromBody] CreateCollectionRequest request, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Başlık zorunlu", "Koleksiyon başlığı boş olamaz.", "validation-error");
        }

        var slug = SlugHelper.Normalize(string.IsNullOrWhiteSpace(request.Slug) ? request.Title : request.Slug);
        if (await dbContext.Collections.AnyAsync(c => c.Slug == slug, cancellationToken))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Slug kullanımda", $"'{slug}' slug değerine sahip bir koleksiyon zaten mevcut.", "business-rule-violation");
        }

        var (coverAsset, coverError) = await ValidateAssetAsync(request.CoverMediaAssetId, cancellationToken);
        if (coverError is not null) return coverError;
        var (cardAsset, cardError) = await ValidateAssetAsync(request.CardMediaAssetId, cancellationToken);
        if (cardError is not null) return cardError;

        var coverUrl = !string.IsNullOrWhiteSpace(request.CoverImageUrl)
            ? request.CoverImageUrl.Trim()
            : coverAsset is not null
                ? $"/api/v1/public/media/file?key={Uri.EscapeDataString(coverAsset.StorageKey)}"
                : string.Empty;

        var cardUrl = !string.IsNullOrWhiteSpace(request.CardImageUrl)
            ? request.CardImageUrl.Trim()
            : cardAsset is not null
                ? $"/api/v1/public/media/file?key={Uri.EscapeDataString(cardAsset.StorageKey)}"
                : string.Empty;

        var col = new Collection
        {
            Id = Guid.NewGuid(),
            StoreId = request.StoreId,
            Slug = slug,
            Title = request.Title.Trim(),
            Subtitle = request.Subtitle?.Trim() ?? string.Empty,
            CuratorNote = request.CuratorNote?.Trim() ?? string.Empty,
            CoverImageUrl = coverUrl,
            CoverMediaAssetId = coverAsset?.Id,
            CardImageUrl = cardUrl,
            CardMediaAssetId = cardAsset?.Id,
            CoverAltText = (request.CoverAltText ?? coverAsset?.AltText ?? request.Title).Trim(),
            Season = request.Season?.Trim() ?? string.Empty,
            IsEditorPick = request.IsEditorPick,
            IsFeaturedHome = request.IsFeaturedHome,
            DisplayOrder = request.DisplayOrder,
            IsActive = request.IsActive,
            IsPublished = request.IsPublished,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        dbContext.Collections.Add(col);
        await SyncCollectionMediaUsageAsync(col.Id, coverAsset?.Id, cardAsset?.Id, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);

        await WriteAuditAsync("create", col.Id.ToString(), null, $"{{\"slug\":\"{col.Slug}\",\"title\":\"{col.Title}\"}}", cancellationToken);
        return CreatedAtAction(nameof(GetBySlugOrId), new { slugOrId = col.Slug }, MapDto(col));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = "Arasta.Permission.carsi-koleksiyonlar.edit")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateCollectionRequest request, CancellationToken cancellationToken)
    {
        var col = await dbContext.Collections
            .Include(c => c.CollectionProducts)
            .ThenInclude(cp => cp.Product)
            .FirstOrDefaultAsync(c => c.Id == id, cancellationToken);

        if (col is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Koleksiyon bulunamadı", "Güncellenecek koleksiyon bulunamadı.", "not-found");
        }

        var (coverAsset, coverError) = await ValidateAssetAsync(request.CoverMediaAssetId, cancellationToken);
        if (coverError is not null) return coverError;
        var (cardAsset, cardError) = await ValidateAssetAsync(request.CardMediaAssetId, cancellationToken);
        if (cardError is not null) return cardError;

        col.Title = request.Title.Trim();
        col.Subtitle = request.Subtitle?.Trim() ?? string.Empty;
        col.CuratorNote = request.CuratorNote?.Trim() ?? string.Empty;
        col.CoverImageUrl = !string.IsNullOrWhiteSpace(request.CoverImageUrl)
            ? request.CoverImageUrl.Trim()
            : coverAsset is not null
                ? $"/api/v1/public/media/file?key={Uri.EscapeDataString(coverAsset.StorageKey)}"
                : string.Empty;
        col.CoverMediaAssetId = request.CoverMediaAssetId;
        col.CardImageUrl = !string.IsNullOrWhiteSpace(request.CardImageUrl)
            ? request.CardImageUrl.Trim()
            : cardAsset is not null
                ? $"/api/v1/public/media/file?key={Uri.EscapeDataString(cardAsset.StorageKey)}"
                : string.Empty;
        col.CardMediaAssetId = request.CardMediaAssetId;
        col.CoverAltText = (request.CoverAltText ?? coverAsset?.AltText ?? col.Title).Trim();
        col.Season = request.Season?.Trim() ?? string.Empty;
        col.IsEditorPick = request.IsEditorPick;
        col.IsFeaturedHome = request.IsFeaturedHome;
        col.DisplayOrder = request.DisplayOrder;
        col.IsActive = request.IsActive;
        col.IsPublished = request.IsPublished;
        col.UpdatedAtUtc = DateTimeOffset.UtcNow;

        await SyncCollectionMediaUsageAsync(col.Id, col.CoverMediaAssetId, col.CardMediaAssetId, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);
        await WriteAuditAsync("edit", col.Id.ToString(), null, $"{{\"isPublished\":{col.IsPublished.ToString().ToLowerInvariant()}}}", cancellationToken);

        return Ok(MapDto(col));
    }

    [HttpPut("{id:guid}/products")]
    [Authorize(Policy = "Arasta.Permission.carsi-koleksiyonlar.edit")]
    public async Task<IActionResult> SetProducts(
        Guid id,
        [FromBody] IReadOnlyList<CollectionProductOrderRequest> items,
        CancellationToken cancellationToken)
    {
        var col = await dbContext.Collections
            .Include(c => c.CollectionProducts)
            .FirstOrDefaultAsync(c => c.Id == id, cancellationToken);

        if (col is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Koleksiyon bulunamadı", "Koleksiyon bulunamadı.", "not-found");
        }

        var productIds = items.Select(i => i.ProductId).Distinct().ToList();
        var existingIds = await dbContext.Products
            .Where(p => productIds.Contains(p.Id))
            .Select(p => p.Id)
            .ToListAsync(cancellationToken);

        if (existingIds.Count != productIds.Count)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Ürün bulunamadı", "Koleksiyona eklenmek istenen ürünlerden biri bulunamadı.", "not-found");
        }

        dbContext.CollectionProducts.RemoveRange(col.CollectionProducts);

        foreach (var item in items.GroupBy(i => i.ProductId).Select(g => g.First()))
        {
            dbContext.CollectionProducts.Add(new CollectionProduct
            {
                CollectionId = col.Id,
                ProductId = item.ProductId,
                SortOrder = item.SortOrder,
                AddedAtUtc = DateTimeOffset.UtcNow
            });
        }

        col.UpdatedAtUtc = DateTimeOffset.UtcNow;
        await dbContext.SaveChangesAsync(cancellationToken);

        var updated = await dbContext.Collections.AsNoTracking()
            .Include(c => c.CollectionProducts)
            .ThenInclude(cp => cp.Product)
            .FirstAsync(c => c.Id == id, cancellationToken);

        await WriteAuditAsync("edit", col.Id.ToString(), null, $"{{\"productCount\":{productIds.Count}}}", cancellationToken);
        return Ok(MapDto(updated));
    }

    private Task WriteAuditAsync(string action, string entityId, string? before, string? after, CancellationToken cancellationToken)
    {
        var actorIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        _ = Guid.TryParse(actorIdStr, out var actorId);
        var actorName = User.FindFirstValue("full_name") ?? "admin";
        var roleId = User.FindFirstValue("admin_role");
        var corrId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;

        return auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, roleId, action, AdminModuleIds.CarsiKoleksiyonlar,
                "Collection", entityId, null, before, after, corrId, AuditResult.Success),
            cancellationToken);
    }

    private async Task<(MediaAsset? Asset, IActionResult? Error)> ValidateAssetAsync(
        Guid? assetId,
        CancellationToken cancellationToken)
    {
        if (!assetId.HasValue) return (null, null);
        var asset = await dbContext.MediaAssets.FirstOrDefaultAsync(a => a.Id == assetId.Value, cancellationToken);
        if (asset is null)
        {
            return (null, ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Medya bulunamadı", $"'{assetId.Value}' kimliğine sahip medya kaydı bulunamadı.", "not-found"));
        }
        if (asset.Status == MediaAssetStatus.Archived)
        {
            return (null, ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Arşivli medya kullanılamaz", $"'{asset.Title}' medyası arşivlenmiş olduğu için koleksiyona bağlanamaz.", "business-rule-violation"));
        }
        return (asset, null);
    }

    private async Task SyncCollectionMediaUsageAsync(
        Guid collectionId,
        Guid? coverMediaAssetId,
        Guid? cardMediaAssetId,
        CancellationToken cancellationToken)
    {
        var existing = await dbContext.MediaUsages
            .Where(u => u.TargetType == MediaUsageTargetType.CollectionCover && u.TargetId == collectionId)
            .ToListAsync(cancellationToken);
        dbContext.MediaUsages.RemoveRange(existing);

        var now = DateTimeOffset.UtcNow;
        if (coverMediaAssetId.HasValue)
        {
            dbContext.MediaUsages.Add(new MediaUsage
            {
                Id = Guid.NewGuid(),
                MediaAssetId = coverMediaAssetId.Value,
                TargetType = MediaUsageTargetType.CollectionCover,
                TargetId = collectionId,
                FieldName = "coverImage",
                CreatedAtUtc = now
            });
        }
        if (cardMediaAssetId.HasValue)
        {
            dbContext.MediaUsages.Add(new MediaUsage
            {
                Id = Guid.NewGuid(),
                MediaAssetId = cardMediaAssetId.Value,
                TargetType = MediaUsageTargetType.CollectionCover,
                TargetId = collectionId,
                FieldName = "cardImage",
                CreatedAtUtc = now
            });
        }
    }

    private static CollectionDto MapDto(Collection c) => new(
        c.Id, c.StoreId, c.Slug, c.Title, c.Subtitle, c.CuratorNote,
        c.CoverImageUrl, c.Season, c.IsEditorPick, c.IsFeaturedHome,
        c.DisplayOrder, c.IsActive, c.IsPublished,
        c.CollectionProducts
            .OrderBy(cp => cp.SortOrder)
            .Select(cp => new CollectionProductItemDto(
                cp.ProductId,
                cp.Product?.Title ?? string.Empty,
                cp.Product?.Slug ?? string.Empty,
                cp.Product?.PriceKurus ?? 0,
                cp.SortOrder))
            .ToList(),
        c.CreatedAtUtc, c.UpdatedAtUtc,
        c.CoverMediaAssetId, c.CardImageUrl, c.CardMediaAssetId, c.CoverAltText);
}
