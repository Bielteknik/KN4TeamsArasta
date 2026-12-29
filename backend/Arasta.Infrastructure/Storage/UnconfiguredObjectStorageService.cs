using Arasta.Application.Storage;
using Arasta.Domain.Media;

namespace Arasta.Infrastructure.Storage;

public sealed class UnconfiguredObjectStorageService : IObjectStorageService
{
    public string ProviderName => "Unconfigured";
    public bool IsConfigured => false;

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
            Status: "object_storage_not_configured",
            ObjectKey: key,
            Detail: "Nesne depolama (S3/Blob) henüz yapılandırılmadığı için dosya yüklenmedi."));
    }

    public Task<PresignedUploadResult> CreatePresignedUploadAsync(
        string storageKey,
        string contentType,
        long fileSize,
        TimeSpan ttl,
        CancellationToken cancellationToken = default)
    {
        return Task.FromResult(new PresignedUploadResult(
            Supported: false,
            Status: "object_storage_not_configured",
            UploadUrl: null,
            StorageKey: storageKey,
            ExpiresAtUtc: DateTimeOffset.UtcNow.Add(ttl),
            Detail: "Nesne depolama yapılandırılmadığı için presigned upload URL üretilemedi."));
    }

    public string? CreatePresignedDownloadUrl(string storageKey, TimeSpan ttl) => null;

    public Task<bool> PutObjectAsync(string storageKey, byte[] data, string contentType, CancellationToken cancellationToken = default)
        => Task.FromResult(false);

    public Task<byte[]?> GetObjectAsync(string storageKey, CancellationToken cancellationToken = default)
        => Task.FromResult<byte[]?>(null);

    public Task<bool> DeleteObjectAsync(string storageKey, CancellationToken cancellationToken = default)
        => Task.FromResult(false);
}
