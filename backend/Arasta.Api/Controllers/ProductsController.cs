using System.Security.Claims;
using Arasta.Api.Common;
using Arasta.Api.Middleware;
using Arasta.Application.Catalog;
using Arasta.Application.Storage;
using Arasta.Domain.Catalog;
using Arasta.Domain.Common;
using Arasta.Domain.Media;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/products")]
public sealed class ProductsController(
    ArastaDbContext dbContext,
    IObjectStorageService objectStorageService) : ControllerBase
{
    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> GetPublicProducts(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? search = null,
        [FromQuery] string? categorySlug = null,
        [FromQuery] Guid? storeId = null,
        [FromQuery] long? minPriceKurus = null,
        [FromQuery] long? maxPriceKurus = null,
        [FromQuery] string? sortBy = "newest",
        CancellationToken cancellationToken = default)
    {
        var paged = new PagedQuery(page, pageSize, search, sortBy);

        var query = dbContext.Products.AsNoTracking()
            .Include(p => p.Store).ThenInclude(s => s.Vendor)
            .Include(p => p.Category).ThenInclude(c => c.ParentCategory)
            .Include(p => p.Images)
            .Include(p => p.Variants)
            .Include(p => p.Stocks)
            .Where(p =>
                p.IsPublished &&
                p.ModerationStatus == ModerationStatus.Published &&
                p.Store.IsPublished &&
                (p.Store.ModerationStatus == ModerationStatus.Approved || p.Store.ModerationStatus == ModerationStatus.Published) &&
                !p.Store.Vendor.IsSuspended &&
                p.Store.OperatingStatus != StoreOperatingStatus.Closed);

        if (!string.IsNullOrWhiteSpace(categorySlug))
        {
            query = query.Where(p =>
                p.Category.Slug == categorySlug ||
                (p.Category.ParentCategory != null && p.Category.ParentCategory.Slug == categorySlug));
        }

        if (storeId is { } sid)
        {
            query = query.Where(p => p.StoreId == sid);
        }

        if (minPriceKurus is { } minP)
        {
            query = query.Where(p => p.PriceKurus >= minP);
        }

        if (maxPriceKurus is { } maxP)
        {
            query = query.Where(p => p.PriceKurus <= maxP);
        }

        if (!string.IsNullOrWhiteSpace(paged.Search))
        {
            var term = paged.Search.Trim().ToLowerInvariant();
            query = query.Where(p =>
                p.Title.ToLower().Contains(term) ||
                p.SubCraft.ToLower().Contains(term) ||
                p.Store.StoreName.ToLower().Contains(term));
        }

        query = sortBy?.ToLowerInvariant() switch
        {
            "price_asc" => query.OrderBy(p => p.PriceKurus),
            "price_desc" => query.OrderByDescending(p => p.PriceKurus),
            _ => query.OrderByDescending(p => p.CreatedAtUtc)
        };

        var totalCount = await query.CountAsync(cancellationToken);
        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);

        var items = await query
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        return Ok(new PagedResponse<ProductDto>(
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
        var product = await dbContext.Products.AsNoTracking()
            .Include(p => p.Store).ThenInclude(s => s.Vendor)
            .Include(p => p.Category)
            .Include(p => p.Images)
            .Include(p => p.Variants)
            .Include(p => p.Stocks)
            .FirstOrDefaultAsync(p => isGuid ? p.Id == id : p.Slug == slugOrId, cancellationToken);

        if (product is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Ürün bulunamadı", $"'{slugOrId}' ürünü bulunamadı.", "not-found");
        }

        var isOwner = Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var uid) &&
                      product.Store.Vendor.UserId == uid;
        var isAdmin = string.Equals(User.FindFirstValue("user_type"), "Admin", StringComparison.OrdinalIgnoreCase);

        if (!isOwner && !isAdmin &&
            (!product.IsPublished || product.ModerationStatus != ModerationStatus.Published ||
             !product.Store.IsEligibleForSale(product.Store.Vendor.IsSuspended)))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Ürün bulunamadı", "Ürün yayında değil veya erişime kapalı.", "not-found");
        }

        return Ok(MapDto(product));
    }

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> Create([FromBody] CreateProductRequest request, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Yetkisiz", "Kullanıcı kimliği doğrulanamadı.", "unauthorized");
        }

        if (request.PriceKurus <= 0)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz fiyat", "Ürün fiyatı 0 kuruş üzerinde olmalıdır.", "validation-error");
        }

        if (request.InitialStock < 0)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Negatif stok engellendi", "Başlangıç stoku negatif olamaz.", "business-rule-violation");
        }

        var store = await dbContext.Stores
            .Include(s => s.Vendor)
            .FirstOrDefaultAsync(s => s.Id == request.StoreId, cancellationToken);

        if (store is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Mağaza bulunamadı", "Belirtilen mağaza bulunamadı.", "not-found");
        }

        if (store.Vendor.UserId != userId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Sahiplik ihlali", "Yalnızca kendi mağazanıza ürün ekleyebilirsiniz.", "forbidden");
        }

        var category = await dbContext.Categories.FirstOrDefaultAsync(c => c.Id == request.CategoryId, cancellationToken);
        if (category is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Kategori bulunamadı", "Seçilen kategori bulunamadı.", "not-found");
        }

        if (!Enum.TryParse<ProductionType>(request.ProductionType, true, out var prodType))
            prodType = ProductionType.ReadyToShip;
        if (!Enum.TryParse<DeliverySpeed>(request.DeliverySpeed, true, out var delivSpeed))
            delivSpeed = DeliverySpeed.Fast;
        if (!Enum.TryParse<StockPolicy>(request.StockPolicy, true, out var stockPolicy))
            stockPolicy = StockPolicy.TrackInventory;

        var baseSlug = SlugHelper.Normalize(string.IsNullOrWhiteSpace(request.Slug) ? request.Title : request.Slug);
        var slug = baseSlug;
        if (await dbContext.Products.AnyAsync(p => p.Slug == slug, cancellationToken))
        {
            slug = $"{baseSlug}-{Guid.NewGuid().ToString("N")[..6]}";
        }

        var product = new Product
        {
            Id = Guid.NewGuid(),
            StoreId = store.Id,
            VendorId = store.VendorId,
            CategoryId = category.Id,
            Title = request.Title.Trim(),
            Slug = slug,
            ShortDescription = request.ShortDescription.Trim(),
            Description = request.Description.Trim(),
            SubCraft = request.SubCraft.Trim(),
            Material = request.Material.Trim(),
            Dimensions = request.Dimensions.Trim(),
            ProductionTime = request.ProductionTime.Trim(),
            ProductionType = prodType,
            DeliverySpeed = delivSpeed,
            DeliveryDays = Math.Max(1, request.DeliveryDays),
            StockPolicy = stockPolicy,
            PriceKurus = request.PriceKurus,
            DiscountedPriceKurus = request.DiscountedPriceKurus,
            Currency = "TRY",
            ModerationStatus = ModerationStatus.Draft,
            IsPublished = false,
            SeoTitle = request.SeoTitle?.Trim(),
            SeoDescription = request.SeoDescription?.Trim(),
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        var stock = ProductStock.Create(product.Id, null, request.InitialStock);

        dbContext.Products.Add(product);
        dbContext.ProductStocks.Add(stock);
        await dbContext.SaveChangesAsync(cancellationToken);

        var loaded = await LoadProductAsync(product.Id, cancellationToken);
        return CreatedAtAction(nameof(GetBySlugOrId), new { slugOrId = product.Slug }, MapDto(loaded!));
    }

    [HttpPut("{id:guid}")]
    [Authorize]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateProductRequest request, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Yetkisiz", "Kullanıcı kimliği doğrulanamadı.", "unauthorized");
        }

        if (request.PriceKurus <= 0)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz fiyat", "Ürün fiyatı 0 kuruş üzerinde olmalıdır.", "validation-error");
        }

        var product = await dbContext.Products
            .Include(p => p.Store).ThenInclude(s => s.Vendor)
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

        if (product is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Ürün bulunamadı", "Güncellenecek ürün bulunamadı.", "not-found");
        }

        if (product.Store.Vendor.UserId != userId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Sahiplik ihlali", "Yalnızca kendi ürününüzü düzenleyebilirsiniz.", "forbidden");
        }

        var needsReModeration = product.RequiresReModeration(
            request.Title.Trim(),
            request.PriceKurus,
            request.CategoryId,
            request.Description.Trim());

        product.CategoryId = request.CategoryId;
        product.Title = request.Title.Trim();
        product.ShortDescription = request.ShortDescription.Trim();
        product.Description = request.Description.Trim();
        product.SubCraft = request.SubCraft.Trim();
        product.Material = request.Material.Trim();
        product.Dimensions = request.Dimensions.Trim();
        product.ProductionTime = request.ProductionTime.Trim();
        product.DeliveryDays = Math.Max(1, request.DeliveryDays);
        product.PriceKurus = request.PriceKurus;
        product.DiscountedPriceKurus = request.DiscountedPriceKurus;
        product.SeoTitle = request.SeoTitle?.Trim();
        product.SeoDescription = request.SeoDescription?.Trim();
        product.UpdatedAtUtc = DateTimeOffset.UtcNow;

        if (needsReModeration)
        {
            product.ModerationStatus = ModerationStatus.PendingReview;
            product.IsPublished = false;
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        var loaded = await LoadProductAsync(product.Id, cancellationToken);
        return Ok(MapDto(loaded!));
    }

    [HttpPost("{id:guid}/submit")]
    [Authorize]
    public async Task<IActionResult> SubmitForModeration(Guid id, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Yetkisiz", "Kullanıcı kimliği doğrulanamadı.", "unauthorized");
        }

        var product = await dbContext.Products
            .Include(p => p.Store).ThenInclude(s => s.Vendor)
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

        if (product is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Ürün bulunamadı", "Ürün bulunamadı.", "not-found");
        }

        if (product.Store.Vendor.UserId != userId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Sahiplik ihlali", "Yalnızca kendi ürününüzü onaya gönderebilirsiniz.", "forbidden");
        }

        if (!ModerationTransitions.CanTransition(product.ModerationStatus, ModerationStatus.PendingReview))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Geçersiz durum geçişi",
                $"'{product.ModerationStatus}' durumundaki ürün onaya gönderilemez.",
                "business-rule-violation");
        }

        product.ModerationStatus = ModerationStatus.PendingReview;
        product.IsPublished = false;
        product.UpdatedAtUtc = DateTimeOffset.UtcNow;

        await dbContext.SaveChangesAsync(cancellationToken);
        var loaded = await LoadProductAsync(product.Id, cancellationToken);
        return Ok(MapDto(loaded!));
    }

    [HttpPost("{id:guid}/variants")]
    [Authorize]
    public async Task<IActionResult> AddVariant(
        Guid id,
        [FromBody] CreateProductVariantRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Yetkisiz", "Kullanıcı kimliği doğrulanamadı.", "unauthorized");
        }

        if (request.InitialStock < 0)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Negatif stok engellendi", "Varyant başlangıç stoku negatif olamaz.", "business-rule-violation");
        }

        var product = await dbContext.Products
            .Include(p => p.Store).ThenInclude(s => s.Vendor)
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

        if (product is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Ürün bulunamadı", "Varyant eklenecek ürün bulunamadı.", "not-found");
        }

        if (product.Store.Vendor.UserId != userId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Sahiplik ihlali", "Yalnızca kendi ürününüze varyant ekleyebilirsiniz.", "forbidden");
        }

        var normalizedSku = request.Sku.Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(normalizedSku) ||
            await dbContext.ProductVariants.AnyAsync(v => v.Sku == normalizedSku, cancellationToken))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "SKU kullanımda", "Varyant SKU değeri benzersiz olmalıdır.", "business-rule-violation");
        }

        var variant = new ProductVariant
        {
            Id = Guid.NewGuid(),
            ProductId = product.Id,
            Name = request.Name.Trim(),
            Sku = normalizedSku,
            PriceDeltaKurus = request.PriceDeltaKurus,
            OptionsJson = string.IsNullOrWhiteSpace(request.OptionsJson) ? "{}" : request.OptionsJson.Trim(),
            IsActive = request.IsActive,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        var variantStock = ProductStock.Create(product.Id, variant.Id, request.InitialStock);

        dbContext.ProductVariants.Add(variant);
        dbContext.ProductStocks.Add(variantStock);
        await dbContext.SaveChangesAsync(cancellationToken);

        return Created(
            $"/api/v1/products/{product.Id}/variants/{variant.Id}",
            new ProductVariantDto(
                variant.Id, variant.ProductId, variant.Name, variant.Sku,
                variant.PriceDeltaKurus, variant.OptionsJson, variant.IsActive,
                variantStock.QuantityOnHand));
    }

    [HttpPost("{id:guid}/stock")]
    [Authorize]
    public async Task<IActionResult> AdjustStock(
        Guid id,
        [FromBody] AdjustStockRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Yetkisiz", "Kullanıcı kimliği doğrulanamadı.", "unauthorized");
        }

        var product = await dbContext.Products
            .Include(p => p.Store).ThenInclude(s => s.Vendor)
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

        if (product is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Ürün bulunamadı", "Ürün bulunamadı.", "not-found");
        }

        if (product.Store.Vendor.UserId != userId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Sahiplik ihlali", "Yalnızca kendi ürününüzün stoğunu güncelleyebilirsiniz.", "forbidden");
        }

        var stock = await dbContext.ProductStocks.FirstOrDefaultAsync(
            s => s.ProductId == id && s.VariantId == request.VariantId,
            cancellationToken);

        if (stock is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Stok kaydı bulunamadı", "İlgili ürün/varyant stok kaydı bulunamadı.", "not-found");
        }

        if (request.ExpectedRowVersion is { } expected && stock.RowVersion != expected)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 409, ApiErrorCodes.ConcurrencyConflict,
                "Eşzamanlılık çakışması",
                "Stok kaydı başka bir işlem tarafından güncellenmiş. Güncel veriyi çekip tekrar deneyin.",
                "concurrency-conflict");
        }

        StockMovement movement;
        try
        {
            var corrId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
            movement = stock.Adjust(request.Delta, request.Reason, userId, corrId);
        }
        catch (InvalidOperationException ex)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Negatif stok engellendi", ex.Message, "business-rule-violation");
        }

        dbContext.StockMovements.Add(movement);

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 409, ApiErrorCodes.ConcurrencyConflict,
                "Eşzamanlılık çakışması",
                "Stok kaydı eşzamanlı bir güncelleme nedeniyle çakıştı.",
                "concurrency-conflict");
        }

        return Ok(new
        {
            stockId = stock.Id,
            productId = stock.ProductId,
            variantId = stock.VariantId,
            quantityOnHand = stock.QuantityOnHand,
            rowVersion = stock.RowVersion,
            movementId = movement.Id
        });
    }

    [HttpPost("{id:guid}/images")]
    [Authorize]
    public async Task<IActionResult> PrepareImageUpload(
        Guid id,
        [FromBody] RegisterProductImageRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Yetkisiz", "Kullanıcı kimliği doğrulanamadı.", "unauthorized");
        }

        var product = await dbContext.Products
            .Include(p => p.Store).ThenInclude(s => s.Vendor)
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

        if (product is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Ürün bulunamadı", "Ürün bulunamadı.", "not-found");
        }

        if (product.Store.Vendor.UserId != userId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Sahiplik ihlali", "Yalnızca kendi ürününüze görsel yükleyebilirsiniz.", "forbidden");
        }

        var storageResult = await objectStorageService.PrepareUploadAsync(
            new ImageUploadValidationRequest(request.FileName, request.ContentType, request.SizeBytes, "products", product.Id),
            cancellationToken);

        if (storageResult.Status == "validation_failed")
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz görsel dosyası", storageResult.Detail ?? "Görsel doğrulanamadı.", "validation-error");
        }

        if (!storageResult.Uploaded)
        {
            return StatusCode(StatusCodes.Status501NotImplemented, new
            {
                uploaded = false,
                status = storageResult.Status,
                objectKey = storageResult.ObjectKey,
                detail = storageResult.Detail
            });
        }

        return Ok(storageResult);
    }

    [HttpPut("{id:guid}/images")]
    [Authorize]
    public async Task<IActionResult> SyncImages(
        Guid id,
        [FromBody] SyncProductImagesRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Yetkisiz", "Kullanıcı kimliği doğrulanamadı.", "unauthorized");
        }

        var product = await dbContext.Products
            .Include(p => p.Store).ThenInclude(s => s.Vendor)
            .Include(p => p.Images)
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

        if (product is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Ürün bulunamadı", "Ürün bulunamadı.", "not-found");
        }

        var isAdmin = string.Equals(User.FindFirstValue("user_type"), "Admin", StringComparison.OrdinalIgnoreCase);
        if (!isAdmin && product.Store.Vendor.UserId != userId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Sahiplik ihlali", "Yalnızca kendi ürününüzün görsellerini güncelleyebilirsiniz.", "forbidden");
        }

        var items = request.Images ?? [];
        var assetIds = items
            .Where(i => i.MediaAssetId.HasValue)
            .Select(i => i.MediaAssetId!.Value)
            .Distinct()
            .ToList();

        var assetsById = assetIds.Count == 0
            ? new Dictionary<Guid, MediaAsset>()
            : await dbContext.MediaAssets
                .Where(a => assetIds.Contains(a.Id))
                .ToDictionaryAsync(a => a.Id, cancellationToken);

        foreach (var aid in assetIds)
        {
            if (!assetsById.TryGetValue(aid, out var asset))
            {
                return ApiProblemDetailsHelper.Create(
                    HttpContext, 404, ApiErrorCodes.NotFound,
                    "Medya bulunamadı", $"'{aid}' kimliğine sahip medya kaydı bulunamadı.", "not-found");
            }
            if (asset.Status == MediaAssetStatus.Archived)
            {
                return ApiProblemDetailsHelper.Create(
                    HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                    "Arşivli medya kullanılamaz", $"'{asset.Title}' medyası arşivlenmiş olduğu için ürüne bağlanamaz.", "business-rule-violation");
            }
        }

        dbContext.ProductImages.RemoveRange(product.Images);

        var hasPrimary = items.Any(i => i.IsPrimary);
        var now = DateTimeOffset.UtcNow;
        var ordered = items.OrderBy(i => i.DisplayOrder).ToList();
        for (var idx = 0; idx < ordered.Count; idx++)
        {
            var item = ordered[idx];
            MediaAsset? asset = item.MediaAssetId.HasValue ? assetsById[item.MediaAssetId.Value] : null;
            var resolvedUrl = !string.IsNullOrWhiteSpace(item.Url)
                ? item.Url.Trim()
                : asset is not null
                    ? $"/api/v1/public/media/file?key={Uri.EscapeDataString(asset.StorageKey)}"
                    : string.Empty;

            if (string.IsNullOrWhiteSpace(resolvedUrl))
            {
                return ApiProblemDetailsHelper.Create(
                    HttpContext, 400, ApiErrorCodes.ValidationError,
                    "Geçersiz görsel URL", "Her ürün görseli için geçerli bir URL veya medya varlığı gereklidir.", "validation-error");
            }

            var isPrimary = item.IsPrimary || (!hasPrimary && idx == 0);
            dbContext.ProductImages.Add(new ProductImage
            {
                Id = Guid.NewGuid(),
                ProductId = product.Id,
                MediaAssetId = asset?.Id,
                ObjectKey = asset?.StorageKey ?? string.Empty,
                Url = resolvedUrl,
                AltText = (item.AltText ?? asset?.AltText ?? product.Title).Trim(),
                ImageType = string.IsNullOrWhiteSpace(item.ImageType) ? (isPrimary ? "Ana Görünüm" : "Detay") : item.ImageType.Trim(),
                DisplayOrder = idx,
                IsPrimary = isPrimary,
                CreatedAtUtc = now
            });
        }

        var existingUsages = await dbContext.MediaUsages
            .Where(u => u.TargetType == MediaUsageTargetType.ProductImage && u.TargetId == product.Id)
            .ToListAsync(cancellationToken);
        dbContext.MediaUsages.RemoveRange(existingUsages);

        foreach (var aid in assetIds)
        {
            dbContext.MediaUsages.Add(new MediaUsage
            {
                Id = Guid.NewGuid(),
                MediaAssetId = aid,
                TargetType = MediaUsageTargetType.ProductImage,
                TargetId = product.Id,
                FieldName = "productImage",
                CreatedAtUtc = now
            });
        }

        product.UpdatedAtUtc = now;
        await dbContext.SaveChangesAsync(cancellationToken);

        var reloaded = await LoadProductAsync(product.Id, cancellationToken);
        return Ok(MapDto(reloaded!));
    }

    private Task<Product?> LoadProductAsync(Guid id, CancellationToken cancellationToken)
        => dbContext.Products.AsNoTracking()
            .Include(p => p.Store).ThenInclude(s => s.Vendor)
            .Include(p => p.Category)
            .Include(p => p.Images)
            .Include(p => p.Variants)
            .Include(p => p.Stocks)
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

    private bool TryGetCurrentUserId(out Guid userId)
        => Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out userId);

    internal static ProductDto MapDto(Product p)
    {
        var stockByVariant = p.Stocks.Where(s => s.VariantId != null)
            .ToDictionary(s => s.VariantId!.Value, s => s.QuantityOnHand);

        var totalStock = p.Variants.Count > 0
            ? p.Variants.Where(v => v.IsActive).Sum(v => stockByVariant.GetValueOrDefault(v.Id, 0))
            : p.Stocks.Where(s => s.VariantId == null).Sum(s => s.QuantityOnHand);

        return new ProductDto(
            p.Id, p.StoreId, p.Store?.StoreName ?? string.Empty, p.VendorId,
            p.CategoryId, p.Category?.Slug ?? string.Empty, p.Category?.Name ?? string.Empty,
            p.Title, p.Slug, p.ShortDescription, p.Description, p.SubCraft,
            p.Material, p.Dimensions, p.ProductionTime, p.ProductionType.ToString(),
            p.DeliverySpeed.ToString(), p.DeliveryDays, p.StockPolicy.ToString(),
            p.PriceKurus, p.DiscountedPriceKurus, p.Currency,
            p.ModerationStatus.ToString(), p.IsPublished, p.RejectionReason,
            p.SeoTitle, p.SeoDescription, totalStock,
            p.Images.OrderBy(i => i.DisplayOrder).Select(i => new ProductImageDto(
                i.Id, i.ObjectKey, i.Url, i.AltText, i.ImageType, i.DisplayOrder, i.IsPrimary, i.MediaAssetId)).ToList(),
            p.Variants.Select(v => new ProductVariantDto(
                v.Id, v.ProductId, v.Name, v.Sku, v.PriceDeltaKurus, v.OptionsJson, v.IsActive,
                stockByVariant.GetValueOrDefault(v.Id, 0))).ToList(),
            p.CreatedAtUtc, p.UpdatedAtUtc);
    }
}
