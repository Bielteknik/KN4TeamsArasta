using Arasta.Api.Common;
using Arasta.Application.Storage;
using Arasta.Domain.Common;
using Arasta.Domain.Media;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/public/media")]
[AllowAnonymous]
public sealed class PublicMediaController(
    ArastaDbContext dbContext,
    IObjectStorageService objectStorageService) : ControllerBase
{
    [HttpGet("file")]
    public async Task<IActionResult> GetFile([FromQuery] string key, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(key) ||
            key.StartsWith('/') ||
            key.Contains("..", StringComparison.Ordinal) ||
            key.Contains('\\') ||
            key.Contains('\0'))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz dosya anahtarı", "Dosya anahtarı geçersiz.", "validation-error");
        }

        var asset = await dbContext.MediaAssets
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.StorageKey == key && a.Status == MediaAssetStatus.Ready, cancellationToken);

        if (asset is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Medya bulunamadı", "İstenen medya dosyası yayında değil veya bulunamadı.", "not-found");
        }

        var bytes = await objectStorageService.GetObjectAsync(key, cancellationToken);
        if (bytes is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Dosya bulunamadı", "Medya içeriği depolama katmanında bulunamadı.", "not-found");
        }

        return File(bytes, asset.ContentType);
    }
}
