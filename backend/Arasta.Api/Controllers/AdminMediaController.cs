using System.Security.Claims;
using System.Text.Json;
using Arasta.Api.Common;
using Arasta.Api.Middleware;
using Arasta.Application.Audit;
using Arasta.Application.Media;
using Arasta.Application.Storage;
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
[Route("api/v1/admin/media")]
[Authorize]
public sealed class AdminMediaController(
    ArastaDbContext dbContext,
    IObjectStorageService objectStorageService,
    IAuditLogService auditLogService) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = "Arasta.Permission.icerik.view")]
    public async Task<IActionResult> List(
        [FromQuery] MediaAssetStatus? status = null,
        [FromQuery] Guid? folderId = null,
        [FromQuery] string? format = null,
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var paged = new PagedQuery(page, pageSize, search);
        var query = dbContext.MediaAssets
            .AsNoTracking()
            .Include(a => a.Usages)
            .AsQueryable();

        if (status.HasValue)
        {
            query = query.Where(a => a.Status == status.Value);
        }

        if (folderId.HasValue)
        {
            query = query.Where(a => a.FolderId == folderId.Value);
        }

        if (!string.IsNullOrWhiteSpace(format))
        {
            var fmt = format.Trim().ToLowerInvariant();
            query = query.Where(a => a.Format == fmt);
        }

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
    [Authorize(Policy = "Arasta.Permission.icerik.view")]
    public async Task<IActionResult> GetById(Guid id, CancellationToken cancellationToken)
    {
        var asset = await dbContext.MediaAssets
            .AsNoTracking()
            .Include(a => a.Variants)
            .Include(a => a.Usages)
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        if (asset is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Medya bulunamadı", $"'{id}' kimliğine sahip medya kaydı bulunamadı.", "not-found");
        }

        return Ok(MapDetailDto(asset));
    }

    [HttpPost("upload")]
    [Authorize(Policy = "Arasta.Permission.icerik.create")]
    public async Task<IActionResult> InitiateUpload(
        [FromBody] InitiateMediaUploadRequest request,
        CancellationToken cancellationToken)
    {
        var (isValid, error) = MediaSecurityValidator.ValidateUploadRequest(
            request.FileName, request.ContentType, request.FileSize);

        if (!isValid)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz medya yükleme isteği", error ?? "Dosya doğrulaması başarısız.", "validation-error");
        }

        var (actorId, actorName, actorRole) = GetActor();
        var ownerId = request.OwnerId ?? actorId;
        var storageKey = objectStorageService.GenerateSafeObjectKey(request.Scope, ownerId, request.FileName);
        var sanitizedFileName = MediaSecurityValidator.SanitizeFileName(request.FileName);
        var format = request.ContentType.Trim().ToLowerInvariant().Replace("image/", string.Empty);
        var now = DateTimeOffset.UtcNow;

        var asset = new MediaAsset
        {
            Id = Guid.NewGuid(),
            FolderId = request.FolderId,
            FileName = sanitizedFileName,
            OriginalFileName = sanitizedFileName,
            StorageProvider = objectStorageService.ProviderName,
            StorageKey = storageKey,
            ContentType = request.ContentType.Trim().ToLowerInvariant(),
            FileSize = request.FileSize,
            Format = format,
            Checksum = string.Empty,
            AltText = request.AltText?.Trim() ?? string.Empty,
            Title = string.IsNullOrWhiteSpace(request.Title) ? Path.GetFileNameWithoutExtension(sanitizedFileName) : request.Title.Trim(),
            Status = MediaAssetStatus.Pending,
            CreatedAtUtc = now,
            CreatedBy = actorId,
            UpdatedAtUtc = now
        };

        var ttl = TimeSpan.FromMinutes(15);
        var presigned = await objectStorageService.CreatePresignedUploadAsync(
            storageKey, asset.ContentType, asset.FileSize, ttl, cancellationToken);

        var session = new MediaUploadSession
        {
            Id = Guid.NewGuid(),
            MediaAssetId = asset.Id,
            StorageProvider = objectStorageService.ProviderName,
            StorageKey = storageKey,
            ExpectedContentType = asset.ContentType,
            ExpectedFileSize = asset.FileSize,
            UploadUrl = presigned.UploadUrl ?? string.Empty,
            ExpiresAtUtc = presigned.ExpiresAtUtc,
            IsCompleted = false,
            CreatedAtUtc = now,
            CreatedBy = actorId
        };

        dbContext.MediaAssets.Add(asset);
        dbContext.MediaUploadSessions.Add(session);

        var correlationId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, actorRole,
                AdminPermissionActions.Create, AdminModuleIds.Icerik,
                "MediaAsset", asset.Id.ToString(),
                $"Medya yükleme oturumu başlatıldı ({objectStorageService.ProviderName})",
                null,
                JsonSerializer.Serialize(new { asset.Id, asset.StorageKey, asset.ContentType, asset.FileSize, presigned.Status }),
                correlationId, AuditResult.Success, AuditSeverity.Info),
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(GetById), new { id = asset.Id }, new InitiateMediaUploadResponse(
            asset.Id,
            session.Id,
            objectStorageService.ProviderName,
            storageKey,
            presigned.Supported,
            presigned.Status,
            presigned.UploadUrl,
            presigned.ExpiresAtUtc,
            presigned.Detail));
    }

    [HttpPost("upload/direct")]
    [Authorize(Policy = "Arasta.Permission.icerik.create")]
    [RequestSizeLimit(MediaSecurityValidator.MaxImageBytes)]
    public async Task<IActionResult> DirectUpload(
        [FromForm] IFormFile file,
        [FromForm] Guid? assetId = null,
        [FromForm] Guid? folderId = null,
        [FromForm] string? title = null,
        [FromForm] string? altText = null,
        CancellationToken cancellationToken = default)
    {
        if (file is null || file.Length == 0)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Dosya eksik", "Yüklenecek görsel dosyası sağlanmadı.", "validation-error");
        }

        var (isValidReq, reqError) = MediaSecurityValidator.ValidateUploadRequest(
            file.FileName, file.ContentType, file.Length);
        if (!isValidReq)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz dosya", reqError ?? "Dosya doğrulaması başarısız.", "validation-error");
        }

        if (!objectStorageService.IsConfigured)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Depolama yapılandırılmamış", "Aktif nesne depolama sağlayıcısı yapılandırılmadığı için dosya kaydedilemedi.", "storage-not-configured");
        }

        using var ms = new MemoryStream();
        await file.CopyToAsync(ms, cancellationToken);
        var bytes = ms.ToArray();

        var (sigOk, detectedFormat, sigError) = MediaSecurityValidator.ValidateBinarySignature(bytes, file.ContentType);
        if (!sigOk)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Dosya imzası geçersiz", sigError ?? "Dosya imzası doğrulanamadı.", "validation-error");
        }

        var (actorId, actorName, actorRole) = GetActor();
        var now = DateTimeOffset.UtcNow;
        var checksum = MediaSecurityValidator.ComputeSha256Hex(bytes);
        var (width, height) = MediaSecurityValidator.TryReadDimensions(bytes, detectedFormat);
        var sanitizedFileName = MediaSecurityValidator.SanitizeFileName(file.FileName);

        MediaAsset asset;
        if (assetId.HasValue)
        {
            var existing = await dbContext.MediaAssets
                .Include(a => a.Variants)
                .Include(a => a.UploadSessions)
                .FirstOrDefaultAsync(a => a.Id == assetId.Value, cancellationToken);

            if (existing is null)
            {
                return ApiProblemDetailsHelper.Create(
                    HttpContext, 404, ApiErrorCodes.NotFound,
                    "Medya bulunamadı", $"'{assetId}' kimliğine sahip medya kaydı bulunamadı.", "not-found");
            }
            asset = existing;
        }
        else
        {
            var key = objectStorageService.GenerateSafeObjectKey("media", actorId, file.FileName);
            asset = new MediaAsset
            {
                Id = Guid.NewGuid(),
                FolderId = folderId,
                FileName = sanitizedFileName,
                OriginalFileName = sanitizedFileName,
                StorageProvider = objectStorageService.ProviderName,
                StorageKey = key,
                ContentType = file.ContentType.Trim().ToLowerInvariant(),
                FileSize = bytes.Length,
                Format = detectedFormat,
                AltText = altText?.Trim() ?? string.Empty,
                Title = string.IsNullOrWhiteSpace(title) ? Path.GetFileNameWithoutExtension(sanitizedFileName) : title.Trim(),
                Status = MediaAssetStatus.Processing,
                CreatedAtUtc = now,
                CreatedBy = actorId,
                UpdatedAtUtc = now
            };
            dbContext.MediaAssets.Add(asset);
        }

        var stored = await objectStorageService.PutObjectAsync(asset.StorageKey, bytes, asset.ContentType, cancellationToken);
        if (!stored)
        {
            asset.Status = MediaAssetStatus.Failed;
            asset.ProcessingError = "Nesne depolamaya yazma işlemi başarısız oldu.";
            asset.UpdatedAtUtc = now;
            await dbContext.SaveChangesAsync(cancellationToken);

            return ApiProblemDetailsHelper.Create(
                HttpContext, 502, ApiErrorCodes.InternalError,
                "Depolama hatası", asset.ProcessingError, "storage-write-failed");
        }

        asset.FileSize = bytes.Length;
        asset.Format = detectedFormat;
        asset.Checksum = checksum;
        asset.Width = width;
        asset.Height = height;
        asset.Status = MediaAssetStatus.Ready;
        asset.ProcessingError = null;
        asset.UpdatedAtUtc = now;

        foreach (var session in asset.UploadSessions.Where(s => !s.IsCompleted))
        {
            session.IsCompleted = true;
            session.CompletedAtUtc = now;
        }

        EnsureVariantDescriptors(asset, width ?? 0, height ?? 0, bytes.Length, now);

        var correlationId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, actorRole,
                AdminPermissionActions.Create, AdminModuleIds.Icerik,
                "MediaAsset", asset.Id.ToString(),
                $"Medya dosyası doğrulandı ve yüklendi ({detectedFormat}, {bytes.Length} B)",
                null,
                JsonSerializer.Serialize(new { asset.Id, asset.StorageKey, asset.Checksum, asset.Width, asset.Height }),
                correlationId, AuditResult.Success, AuditSeverity.Info),
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDetailDto(asset));
    }

    [HttpPost("{id:guid}/complete")]
    [Authorize(Policy = "Arasta.Permission.icerik.create")]
    public async Task<IActionResult> CompleteUpload(
        Guid id,
        [FromBody] CompleteMediaUploadRequest request,
        CancellationToken cancellationToken)
    {
        var asset = await dbContext.MediaAssets
            .Include(a => a.Variants)
            .Include(a => a.Usages)
            .Include(a => a.UploadSessions)
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        if (asset is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Medya bulunamadı", $"'{id}' kimliğine sahip medya bulunamadı.", "not-found");
        }

        var session = asset.UploadSessions.FirstOrDefault(s => s.Id == request.SessionId);
        if (session is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Oturum bulunamadı", $"'{request.SessionId}' yükleme oturumu bulunamadı.", "not-found");
        }

        if (!objectStorageService.IsConfigured)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Depolama yapılandırılmamış", "Nesne depolama yapılandırılmadığı için yükleme tamamlanamadı.", "storage-not-configured");
        }

        var bytes = await objectStorageService.GetObjectAsync(asset.StorageKey, cancellationToken);
        if (bytes is null || bytes.Length == 0)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Dosya depolamada bulunamadı", "Yükleme tamamlanmadan önce dosyanın nesne depolamaya yüklenmiş olması gerekir.", "object-missing");
        }

        var (sigOk, detectedFormat, sigError) = MediaSecurityValidator.ValidateBinarySignature(bytes, asset.ContentType);
        if (!sigOk)
        {
            asset.Status = MediaAssetStatus.Failed;
            asset.ProcessingError = sigError;
            asset.UpdatedAtUtc = DateTimeOffset.UtcNow;
            await dbContext.SaveChangesAsync(cancellationToken);

            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Dosya imzası geçersiz", sigError ?? "Dosya imzası doğrulanamadı.", "validation-error");
        }

        var now = DateTimeOffset.UtcNow;
        var (w, h) = MediaSecurityValidator.TryReadDimensions(bytes, detectedFormat);
        asset.FileSize = bytes.Length;
        asset.Format = detectedFormat;
        asset.Checksum = MediaSecurityValidator.ComputeSha256Hex(bytes);
        asset.Width = w ?? request.Width;
        asset.Height = h ?? request.Height;
        if (!string.IsNullOrWhiteSpace(request.Title)) asset.Title = request.Title.Trim();
        if (!string.IsNullOrWhiteSpace(request.AltText)) asset.AltText = request.AltText.Trim();
        asset.Status = MediaAssetStatus.Ready;
        asset.ProcessingError = null;
        asset.UpdatedAtUtc = now;

        session.IsCompleted = true;
        session.CompletedAtUtc = now;

        EnsureVariantDescriptors(asset, asset.Width ?? 0, asset.Height ?? 0, bytes.Length, now);

        var (actorId, actorName, actorRole) = GetActor();
        var correlationId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, actorRole,
                AdminPermissionActions.Edit, AdminModuleIds.Icerik,
                "MediaAsset", asset.Id.ToString(),
                "Medya yükleme oturumu tamamlandı",
                null,
                JsonSerializer.Serialize(new { asset.Id, asset.Checksum, asset.Status }),
                correlationId, AuditResult.Success, AuditSeverity.Info),
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDetailDto(asset));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = "Arasta.Permission.icerik.edit")]
    public async Task<IActionResult> UpdateMetadata(
        Guid id,
        [FromBody] UpdateMediaMetadataRequest request,
        CancellationToken cancellationToken)
    {
        var asset = await dbContext.MediaAssets
            .Include(a => a.Variants)
            .Include(a => a.Usages)
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        if (asset is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Medya bulunamadı", $"'{id}' kimliğine sahip medya bulunamadı.", "not-found");
        }

        if (request.RowVersion.HasValue && request.RowVersion.Value != asset.RowVersion)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 409, ApiErrorCodes.ConcurrencyConflict,
                "Eşzamanlılık çakışması", "Medya kaydı başka bir işlem tarafından güncellenmiş.", "concurrency-conflict");
        }

        var (actorId, actorName, actorRole) = GetActor();
        asset.Title = request.Title.Trim();
        asset.AltText = request.AltText.Trim();
        asset.FolderId = request.FolderId;
        asset.UpdatedAtUtc = DateTimeOffset.UtcNow;

        var correlationId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, actorRole,
                AdminPermissionActions.Edit, AdminModuleIds.Icerik,
                "MediaAsset", asset.Id.ToString(),
                "Medya metadata güncellendi",
                null,
                JsonSerializer.Serialize(new { asset.Title, asset.AltText, asset.FolderId }),
                correlationId, AuditResult.Success, AuditSeverity.Info),
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDetailDto(asset));
    }

    [HttpGet("{id:guid}/variants")]
    [Authorize(Policy = "Arasta.Permission.icerik.view")]
    public async Task<IActionResult> GetVariants(Guid id, CancellationToken cancellationToken)
    {
        var exists = await dbContext.MediaAssets.AnyAsync(a => a.Id == id, cancellationToken);
        if (!exists)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Medya bulunamadı", $"'{id}' kimliğine sahip medya bulunamadı.", "not-found");
        }

        var variants = await dbContext.MediaVariants
            .AsNoTracking()
            .Where(v => v.MediaAssetId == id)
            .OrderBy(v => v.VariantKind)
            .ToListAsync(cancellationToken);

        return Ok(variants.Select(MapVariantDto).ToList());
    }

    [HttpPost("{id:guid}/usages")]
    [Authorize(Policy = "Arasta.Permission.icerik.edit")]
    public async Task<IActionResult> RegisterUsage(
        Guid id,
        [FromBody] RegisterMediaUsageRequest request,
        CancellationToken cancellationToken)
    {
        var asset = await dbContext.MediaAssets.FirstOrDefaultAsync(a => a.Id == id, cancellationToken);
        if (asset is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Medya bulunamadı", $"'{id}' kimliğine sahip medya bulunamadı.", "not-found");
        }

        if (asset.Status == MediaAssetStatus.Archived)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Arşivli medya bağlanamaz", "Arşivlenmiş medya yeni içeriklere bağlanamaz.", "business-rule-violation");
        }

        var field = string.IsNullOrWhiteSpace(request.FieldName) ? "image" : request.FieldName.Trim();
        var existing = await dbContext.MediaUsages.FirstOrDefaultAsync(u =>
            u.MediaAssetId == id &&
            u.TargetType == request.TargetType &&
            u.TargetId == request.TargetId &&
            u.FieldName == field,
            cancellationToken);

        if (existing is not null)
        {
            return Ok(new MediaUsageDto(existing.Id, existing.TargetType.ToString(), existing.TargetId, existing.FieldName, existing.CreatedAtUtc));
        }

        var usage = new MediaUsage
        {
            Id = Guid.NewGuid(),
            MediaAssetId = id,
            TargetType = request.TargetType,
            TargetId = request.TargetId,
            FieldName = field,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };
        dbContext.MediaUsages.Add(usage);
        await dbContext.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(GetById), new { id }, new MediaUsageDto(
            usage.Id, usage.TargetType.ToString(), usage.TargetId, usage.FieldName, usage.CreatedAtUtc));
    }

    [HttpPost("{id:guid}/archive")]
    [HttpDelete("{id:guid}")]
    [Authorize(Policy = "Arasta.Permission.icerik.delete")]
    public async Task<IActionResult> Archive(Guid id, CancellationToken cancellationToken)
    {
        var asset = await dbContext.MediaAssets
            .Include(a => a.Variants)
            .Include(a => a.Usages)
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        if (asset is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Medya bulunamadı", $"'{id}' kimliğine sahip medya bulunamadı.", "not-found");
        }

        var hasProductImageRef = await dbContext.ProductImages.AnyAsync(pi => pi.MediaAssetId == id, cancellationToken);
        var hasCollectionRef = await dbContext.Collections.AnyAsync(
            c => c.CoverMediaAssetId == id || c.CardMediaAssetId == id,
            cancellationToken);
        var idStr = id.ToString();
        var hasCmsRef = await dbContext.ContentItems.AnyAsync(c => c.CoverImageId == idStr, cancellationToken);

        if (asset.Usages.Count > 0 || hasProductImageRef || hasCollectionRef || hasCmsRef)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Medya kullanımda olduğu için silinemez veya arşivlenemez",
                $"Bu medya aktif ürün, koleksiyon veya CMS içeriklerinde ({asset.Usages.Count} kullanım kaydı) kullanıldığı için silinemez.",
                "media-in-use");
        }

        if (!MediaStatusTransitions.CanTransition(asset.Status, MediaAssetStatus.Archived))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Geçersiz durum geçişi", $"'{asset.Status}' durumundaki medya arşivlenemez.", "business-rule-violation");
        }

        var (actorId, actorName, actorRole) = GetActor();
        var now = DateTimeOffset.UtcNow;
        asset.Status = MediaAssetStatus.Archived;
        asset.ArchivedAtUtc = now;
        asset.UpdatedAtUtc = now;

        var correlationId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, actorRole,
                AdminPermissionActions.Delete, AdminModuleIds.Icerik,
                "MediaAsset", asset.Id.ToString(),
                "Medya varlığı arşivlendi",
                null,
                JsonSerializer.Serialize(new { asset.Id, asset.StorageKey, status = "Archived" }),
                correlationId, AuditResult.Success, AuditSeverity.Warning),
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDetailDto(asset));
    }

    [HttpGet("folders")]
    [Authorize(Policy = "Arasta.Permission.icerik.view")]
    public async Task<IActionResult> ListFolders(CancellationToken cancellationToken)
    {
        var folders = await dbContext.MediaFolders
            .AsNoTracking()
            .OrderBy(f => f.Name)
            .ToListAsync(cancellationToken);

        return Ok(folders.Select(f => new MediaFolderDto(
            f.Id, f.ParentFolderId, f.Name, f.Slug, f.CreatedAtUtc)).ToList());
    }

    [HttpPost("folders")]
    [Authorize(Policy = "Arasta.Permission.icerik.create")]
    public async Task<IActionResult> CreateFolder(
        [FromBody] CreateMediaFolderRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Klasör adı zorunlu", "Klasör adı boş olamaz.", "validation-error");
        }

        var slug = SlugHelper.Normalize(string.IsNullOrWhiteSpace(request.Slug) ? request.Name : request.Slug);
        if (await dbContext.MediaFolders.AnyAsync(f => f.Slug == slug, cancellationToken))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Klasör slug kullanımda", $"'{slug}' slug değerine sahip klasör zaten mevcut.", "business-rule-violation");
        }

        var (actorId, _, _) = GetActor();
        var folder = new MediaFolder
        {
            Id = Guid.NewGuid(),
            ParentFolderId = request.ParentFolderId,
            Name = request.Name.Trim(),
            Slug = slug,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            CreatedBy = actorId
        };

        dbContext.MediaFolders.Add(folder);
        await dbContext.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(ListFolders), new MediaFolderDto(
            folder.Id, folder.ParentFolderId, folder.Name, folder.Slug, folder.CreatedAtUtc));
    }

    private void EnsureVariantDescriptors(MediaAsset asset, int origW, int origH, long origBytes, DateTimeOffset now)
    {
        if (asset.Variants.All(v => v.VariantKind != MediaVariantKind.Original))
        {
            var originalVariant = new MediaVariant
            {
                Id = Guid.NewGuid(),
                MediaAssetId = asset.Id,
                VariantKind = MediaVariantKind.Original,
                StorageKey = asset.StorageKey,
                Format = asset.Format,
                ContentType = asset.ContentType,
                Width = origW,
                Height = origH,
                FileSize = origBytes,
                IsGenerated = true,
                CreatedAtUtc = now
            };
            dbContext.MediaVariants.Add(originalVariant);
        }

        var targetWidths = new (MediaVariantKind Kind, int MaxWidth)[]
        {
            (MediaVariantKind.Thumbnail, 320),
            (MediaVariantKind.Card, 640),
            (MediaVariantKind.Detail, 1200),
            (MediaVariantKind.Hero, 1920)
        };

        foreach (var (kind, maxWidth) in targetWidths)
        {
            if (asset.Variants.Any(v => v.VariantKind == kind)) continue;

            var (tw, th) = ComputeAspectRatioDimensions(origW, origH, maxWidth);
            var variant = new MediaVariant
            {
                Id = Guid.NewGuid(),
                MediaAssetId = asset.Id,
                VariantKind = kind,
                StorageKey = $"{asset.StorageKey}.{kind.ToString().ToLowerInvariant()}.webp",
                Format = "webp",
                ContentType = "image/webp",
                Width = tw,
                Height = th,
                FileSize = 0,
                IsGenerated = false, // Pending native WebP/AVIF transcoding pipeline
                CreatedAtUtc = now
            };
            dbContext.MediaVariants.Add(variant);
        }
    }

    private static (int Width, int Height) ComputeAspectRatioDimensions(int origW, int origH, int targetMaxWidth)
    {
        if (origW <= 0 || origH <= 0) return (targetMaxWidth, 0);
        if (origW <= targetMaxWidth) return (origW, origH);
        var scaledH = (int)Math.Round(origH * (targetMaxWidth / (double)origW));
        return (targetMaxWidth, Math.Max(1, scaledH));
    }

    private MediaAssetDetailDto MapDetailDto(MediaAsset a) => new(
        a.Id,
        a.FolderId,
        a.FileName,
        a.OriginalFileName,
        a.StorageProvider,
        a.StorageKey,
        a.ContentType,
        a.FileSize,
        a.Width,
        a.Height,
        a.Format,
        a.Checksum,
        a.AltText,
        a.Title,
        a.Status.ToString(),
        a.ProcessingError,
        a.CreatedAtUtc,
        a.CreatedBy,
        a.UpdatedAtUtc,
        a.ArchivedAtUtc,
        a.RowVersion,
        a.Status == MediaAssetStatus.Ready
            ? objectStorageService.CreatePresignedDownloadUrl(a.StorageKey, TimeSpan.FromMinutes(15))
            : null,
        a.Variants.OrderBy(v => v.VariantKind).Select(MapVariantDto).ToList(),
        a.Usages.Select(u => new MediaUsageDto(u.Id, u.TargetType.ToString(), u.TargetId, u.FieldName, u.CreatedAtUtc)).ToList());

    private MediaVariantDto MapVariantDto(MediaVariant v) => new(
        v.Id,
        v.VariantKind.ToString(),
        v.StorageKey,
        v.Format,
        v.ContentType,
        v.Width,
        v.Height,
        v.FileSize,
        v.IsGenerated,
        v.IsGenerated ? objectStorageService.CreatePresignedDownloadUrl(v.StorageKey, TimeSpan.FromMinutes(15)) : null);

    private (Guid UserId, string UserName, string RoleId) GetActor()
    {
        var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        _ = Guid.TryParse(idStr, out var userId);
        var name = User.FindFirstValue("full_name")
                   ?? User.FindFirstValue(ClaimTypes.Name)
                   ?? User.FindFirstValue(ClaimTypes.Email)
                   ?? "Bilinmeyen Yönetici";
        var roleId = User.FindFirstValue("admin_role") ?? User.FindFirstValue(ClaimTypes.Role) ?? string.Empty;
        return (userId, name, roleId);
    }
}
