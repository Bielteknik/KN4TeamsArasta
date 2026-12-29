namespace Arasta.Application.Storage;

public sealed record ImageUploadValidationRequest(
    string FileName,
    string ContentType,
    long SizeBytes,
    string Scope,
    Guid OwnerId);

public sealed record StorageUploadResult(
    bool Uploaded,
    string Status,
    string? ObjectKey,
    string? Detail);

public sealed record PresignedUploadResult(
    bool Supported,
    string Status,
    string? UploadUrl,
    string StorageKey,
    DateTimeOffset ExpiresAtUtc,
    string? Detail);

public interface IObjectStorageService
{
    string ProviderName { get; }
    bool IsConfigured { get; }
    (bool IsValid, string? ErrorMessage) ValidateImage(ImageUploadValidationRequest request);
    string GenerateSafeObjectKey(string scope, Guid ownerId, string fileName);
    Task<StorageUploadResult> PrepareUploadAsync(ImageUploadValidationRequest request, CancellationToken cancellationToken = default);
    Task<PresignedUploadResult> CreatePresignedUploadAsync(string storageKey, string contentType, long fileSize, TimeSpan ttl, CancellationToken cancellationToken = default);
    string? CreatePresignedDownloadUrl(string storageKey, TimeSpan ttl);
    Task<bool> PutObjectAsync(string storageKey, byte[] data, string contentType, CancellationToken cancellationToken = default);
    Task<byte[]?> GetObjectAsync(string storageKey, CancellationToken cancellationToken = default);
    Task<bool> DeleteObjectAsync(string storageKey, CancellationToken cancellationToken = default);
}
