using System.Security.Claims;
using System.Text.Json;
using Arasta.Api.Common;
using Arasta.Api.Middleware;
using Arasta.Application.Audit;
using Arasta.Application.Media;
using Arasta.Application.Storage;
using Arasta.Domain.Audit;
using Arasta.Domain.Common;
using Arasta.Domain.Identity;
using Arasta.Domain.Media;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/vendor/media")]
[Authorize]
public sealed class VendorMediaController(
    ArastaDbContext dbContext,
    IObjectStorageService objectStorageService,
    IAuditLogService auditLogService) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> ListMyMedia(
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        if (!TryGetCurrentUserId(out var userId))
        {
            return Unauthorized();
        }

        var paged = new PagedQuery(page, pageSize, search);
        var query = dbContext.MediaAssets.AsNoTracking()
            .Include(a => a.Usages)
            .Where(a => a.CreatedBy == userId && a.Status != MediaAssetStatus.Archived);

        if (!string.IsNullOrWhiteSpace(paged.Search))
        {
            var term = paged.Search.Trim().ToLowerInvariant();
            query = query.Where(a =>
                a.Title.ToLower().Contains(term) ||
                a.AltText.ToLower().Contains(term) ||
                a.FileName.ToLower().Contains(term));
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(a => a.CreatedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        var totalPages = (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);
        return Ok(new PagedResponse<MediaAssetSummaryDto>(
            items.Select(a => new MediaAssetSummaryDto(
                a.Id, a.FolderId, a.FileName, a.OriginalFileName, a.StorageProvider,
                a.StorageKey, a.ContentType, a.FileSize, a.Width, a.Height, a.Format,
                a.AltText, a.Title, a.Status.ToString(), a.Usages.Count,
                a.CreatedAtUtc, a.UpdatedAtUtc)).ToList(),
            paged.NormalizedPage,
            paged.NormalizedPageSize,
            totalCount,
            totalPages));
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetMyMediaById(Guid id, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId)) return Unauthorized();

        var asset = await dbContext.MediaAssets.AsNoTracking()
            .Include(a => a.Variants)
            .Include(a => a.Usages)
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        if (asset is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Medya bulunamadı", $"'{id}' kimliğine sahip medya bulunamadı.", "not-found");
        }

        if (asset.CreatedBy != userId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Sahiplik ihlali", "Başka üreticiye ait medya kaydına erişemezsiniz.", "forbidden");
        }

        return Ok(MapDetailDto(asset));
    }

    [HttpPost("upload/direct")]
    [RequestSizeLimit(10 * 1024 * 1024)]
    public async Task<IActionResult> DirectUpload(
        [FromForm] IFormFile file,
        [FromForm] string? title = null,
        [FromForm] string? altText = null,
        CancellationToken cancellationToken = default)
    {
        if (!TryGetCurrentUserId(out var userId)) return Unauthorized();

        var hasVendor = await dbContext.Vendors.AnyAsync(v => v.UserId == userId && !v.IsSuspended, cancellationToken);
        if (!hasVendor)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Üretici hesabı gerekli", "Medya yükleme yalnızca aktif üretici hesaplarına açıktır.", "forbidden");
        }

        if (file is null || file.Length <= 0)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Dosya gerekli", "Yüklenecek dosya boş olamaz.", "validation-error");
        }

        var (reqOk, reqErr) = MediaSecurityValidator.ValidateUploadRequest(file.FileName, file.ContentType, file.Length);
        if (!reqOk)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Dosya doğrulaması başarısız", reqErr ?? "Dosya geçersiz.", "validation-error");
        }

        if (!objectStorageService.IsConfigured)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Depolama yapılandırılmamış", "Aktif nesne depolama sağlayıcısı yapılandırılmadığı için dosya kaydedilemedi.", "storage-not-configured");
        }

        await using var ms = new MemoryStream();
        await file.CopyToAsync(ms, cancellationToken);
        var bytes = ms.ToArray();

        var (sigOk, detectedFormat, sigError) = MediaSecurityValidator.ValidateBinarySignature(bytes, file.ContentType);
        if (!sigOk)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Dosya içeriği doğrulanamadı", sigError ?? "Dosya imzası geçersiz.", "validation-error");
        }

        var (width, height) = MediaSecurityValidator.TryReadDimensions(bytes, detectedFormat);
        var sanitizedFileName = MediaSecurityValidator.SanitizeFileName(file.FileName);
        var storageKey = objectStorageService.GenerateSafeObjectKey("vendor", userId, file.FileName);
        var stored = await objectStorageService.PutObjectAsync(storageKey, bytes, file.ContentType, cancellationToken);
        if (!stored)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 502, ApiErrorCodes.InternalError,
                "Depolama hatası", "Dosya depolama katmanına yazılamadı.", "storage-write-failed");
        }

        var now = DateTimeOffset.UtcNow;
        var asset = new MediaAsset
        {
            Id = Guid.NewGuid(),
            FileName = sanitizedFileName,
            OriginalFileName = sanitizedFileName,
            StorageProvider = objectStorageService.ProviderName,
            StorageKey = storageKey,
            ContentType = file.ContentType.Trim().ToLowerInvariant(),
            FileSize = bytes.Length,
            Width = width,
            Height = height,
            Format = detectedFormat,
            Checksum = MediaSecurityValidator.ComputeSha256Hex(bytes),
            Title = string.IsNullOrWhiteSpace(title) ? Path.GetFileNameWithoutExtension(file.FileName) : title.Trim(),
            AltText = altText?.Trim() ?? string.Empty,
            Status = MediaAssetStatus.Ready,
            CreatedBy = userId,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        dbContext.MediaAssets.Add(asset);
        dbContext.MediaVariants.Add(new MediaVariant
        {
            Id = Guid.NewGuid(),
            MediaAssetId = asset.Id,
            VariantKind = MediaVariantKind.Original,
            StorageKey = storageKey,
            Format = detectedFormat,
            ContentType = asset.ContentType,
            Width = width ?? 0,
            Height = height ?? 0,
            FileSize = bytes.Length,
            IsGenerated = true,
            CreatedAtUtc = now
        });

        var corrId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                userId, User.FindFirstValue(ClaimTypes.Email) ?? "vendor", "vendor",
                AdminPermissionActions.Create, AdminModuleIds.Icerik,
                "MediaAsset", asset.Id.ToString(),
                "Üretici medya dosyası yükledi",
                null, JsonSerializer.Serialize(new { asset.Id, asset.Checksum }),
                corrId, AuditResult.Success, AuditSeverity.Info),
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDetailDto(asset));
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteMyMedia(Guid id, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId)) return Unauthorized();

        var asset = await dbContext.MediaAssets
            .Include(a => a.Usages)
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        if (asset is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Medya bulunamadı", $"'{id}' kimliğine sahip medya bulunamadı.", "not-found");
        }

        if (asset.CreatedBy != userId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Sahiplik ihlali", "Başka üreticiye ait medyayı silemezsiniz.", "forbidden");
        }

        var hasProductRef = await dbContext.ProductImages.AnyAsync(pi => pi.MediaAssetId == id, cancellationToken);
        var hasStoreRef = await dbContext.Stores.AnyAsync(s => s.LogoMediaAssetId == id || s.CoverMediaAssetId == id, cancellationToken);
        if (asset.Usages.Count > 0 || hasProductRef || hasStoreRef)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Medya kullanımda olduğu için silinemez",
                "Bu medya ürün veya mağaza görseli olarak kullanıldığı için silinemez.",
                "media-in-use");
        }

        asset.Status = MediaAssetStatus.Archived;
        asset.ArchivedAtUtc = DateTimeOffset.UtcNow;
        asset.UpdatedAtUtc = DateTimeOffset.UtcNow;
        await dbContext.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private MediaAssetDetailDto MapDetailDto(MediaAsset a) => new(
        a.Id, a.FolderId, a.FileName, a.OriginalFileName, a.StorageProvider,
        a.StorageKey, a.ContentType, a.FileSize, a.Width, a.Height, a.Format,
        a.Checksum, a.AltText, a.Title, a.Status.ToString(), a.ProcessingError,
        a.CreatedAtUtc, a.CreatedBy, a.UpdatedAtUtc, a.ArchivedAtUtc, a.RowVersion,
        a.Status == MediaAssetStatus.Ready
            ? objectStorageService.CreatePresignedDownloadUrl(a.StorageKey, TimeSpan.FromMinutes(15))
            : null,
        a.Variants.OrderBy(v => v.VariantKind).Select(v => new MediaVariantDto(
            v.Id, v.VariantKind.ToString(), v.StorageKey, v.Format, v.ContentType,
            v.Width, v.Height, v.FileSize, v.IsGenerated,
            v.IsGenerated ? objectStorageService.CreatePresignedDownloadUrl(v.StorageKey, TimeSpan.FromMinutes(15)) : null)).ToList(),
        a.Usages.Select(u => new MediaUsageDto(u.Id, u.TargetType.ToString(), u.TargetId, u.FieldName, u.CreatedAtUtc)).ToList());

    private bool TryGetCurrentUserId(out Guid userId)
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        return Guid.TryParse(raw, out userId);
    }
}
