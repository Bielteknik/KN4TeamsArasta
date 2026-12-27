using Arasta.Application.Storage;

namespace Arasta.Infrastructure.Storage;

public sealed class UnconfiguredObjectStorageService : IObjectStorageService
{
    private const long MaxImageBytes = 5 * 1024 * 1024; // 5 MB

    private static readonly IReadOnlyDictionary<string, string> AllowedMimeToExtension =
        new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["image/jpeg"] = ".jpg",
            ["image/png"] = ".png",
            ["image/webp"] = ".webp"
        };

    public bool IsConfigured => false;

    public (bool IsValid, string? ErrorMessage) ValidateImage(ImageUploadValidationRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.FileName))
            return (false, "Dosya adı zorunludur.");

        if (!AllowedMimeToExtension.ContainsKey(request.ContentType))
            return (false, "Yalnızca JPEG, PNG veya WebP görselleri kabul edilir.");

        if (request.SizeBytes <= 0 || request.SizeBytes > MaxImageBytes)
            return (false, "Görsel boyutu 1 byte ile 5 MB arasında olmalıdır.");

        return (true, null);
    }

    public string GenerateSafeObjectKey(string scope, Guid ownerId, string fileName)
    {
        var ext = Path.GetExtension(fileName)?.ToLowerInvariant();
        if (ext is not (".jpg" or ".jpeg" or ".png" or ".webp"))
        {
            ext = ".webp";
        }

        var safeScope = string.Concat(scope.Where(char.IsLetterOrDigit)).ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(safeScope)) safeScope = "media";

        return $"{safeScope}/{ownerId:N}/{Guid.NewGuid():N}{ext}";
    }

    public Task<StorageUploadResult> PrepareUploadAsync(
        ImageUploadValidationRequest request,
        CancellationToken cancellationToken = default)
    {
        var (isValid, error) = ValidateImage(request);
        if (!isValid)
        {
            return Task.FromResult(new StorageUploadResult(false, "validation_failed", null, error));
        }

        var key = GenerateSafeObjectKey(request.Scope, request.OwnerId, request.FileName);
        return Task.FromResult(new StorageUploadResult(
            Uploaded: false,
            Status: "object_storage_not_configured",
            ObjectKey: key,
            Detail: "Nesne depolama (S3/Blob) henüz yapılandırılmadığı için dosya yüklenmedi."));
    }
}
