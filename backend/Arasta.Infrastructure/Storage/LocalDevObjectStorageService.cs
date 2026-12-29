using Arasta.Application.Storage;
using Arasta.Domain.Media;
using Microsoft.Extensions.Options;

namespace Arasta.Infrastructure.Storage;

public sealed class LocalDevObjectStorageService : IObjectStorageService
{
    private readonly string _rootPath;

    public LocalDevObjectStorageService(IOptions<StorageOptions> options)
    {
        var configured = options.Value.LocalRootPath;
        _rootPath = string.IsNullOrWhiteSpace(configured)
            ? Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "App_Data", "arasta-media"))
            : Path.GetFullPath(configured);
    }

    public string ProviderName => "LocalDev";
    public bool IsConfigured => true;

    public (bool IsValid, string? ErrorMessage) ValidateImage(ImageUploadValidationRequest request)
        => MediaSecurityValidator.ValidateUploadRequest(request.FileName, request.ContentType, request.SizeBytes);

    public string GenerateSafeObjectKey(string scope, Guid ownerId, string fileName)
        => MediaSecurityValidator.GenerateRandomStorageKey(scope, ownerId, Path.GetExtension(fileName));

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
            Status: "ready_for_direct_upload",
            ObjectKey: key,
            Detail: "Yerel geliştirme depolaması aktif; API üzerinden doğrudan yükleme yapılabilir."));
    }

    public Task<PresignedUploadResult> CreatePresignedUploadAsync(
        string storageKey,
        string contentType,
        long fileSize,
        TimeSpan ttl,
        CancellationToken cancellationToken = default)
    {
        return Task.FromResult(new PresignedUploadResult(
            Supported: true,
            Status: "local_dev_direct_endpoint",
            UploadUrl: $"/api/v1/admin/media/upload/direct?key={Uri.EscapeDataString(storageKey)}",
            StorageKey: storageKey,
            ExpiresAtUtc: DateTimeOffset.UtcNow.Add(ttl),
            Detail: "Development ortamında yerel depolama doğrudan API uç noktası üzerinden kullanılır."));
    }

    public string? CreatePresignedDownloadUrl(string storageKey, TimeSpan ttl)
        => $"/api/v1/public/media/file?key={Uri.EscapeDataString(storageKey)}";

    public async Task<bool> PutObjectAsync(string storageKey, byte[] data, string contentType, CancellationToken cancellationToken = default)
    {
        var fullPath = ResolveSafePath(storageKey);
        var dir = Path.GetDirectoryName(fullPath);
        if (!string.IsNullOrEmpty(dir))
        {
            Directory.CreateDirectory(dir);
        }

        await File.WriteAllBytesAsync(fullPath, data, cancellationToken);
        return true;
    }

    public async Task<byte[]?> GetObjectAsync(string storageKey, CancellationToken cancellationToken = default)
    {
        var fullPath = ResolveSafePath(storageKey);
        if (!File.Exists(fullPath))
        {
            return null;
        }

        return await File.ReadAllBytesAsync(fullPath, cancellationToken);
    }

    public Task<bool> DeleteObjectAsync(string storageKey, CancellationToken cancellationToken = default)
    {
        var fullPath = ResolveSafePath(storageKey);
        if (!File.Exists(fullPath))
        {
            return Task.FromResult(false);
        }

        File.Delete(fullPath);
        return Task.FromResult(true);
    }

    private string ResolveSafePath(string storageKey)
    {
        if (string.IsNullOrWhiteSpace(storageKey) || storageKey.Contains("..", StringComparison.Ordinal))
        {
            throw new InvalidOperationException("Geçersiz storage key.");
        }

        var normalized = storageKey.Replace('/', Path.DirectorySeparatorChar).TrimStart(Path.DirectorySeparatorChar);
        var combined = Path.GetFullPath(Path.Combine(_rootPath, normalized));
        if (!combined.StartsWith(_rootPath + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("Path traversal girişimi engellendi.");
        }

        return combined;
    }
}
