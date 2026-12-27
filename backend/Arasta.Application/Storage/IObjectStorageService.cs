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

public interface IObjectStorageService
{
    bool IsConfigured { get; }
    (bool IsValid, string? ErrorMessage) ValidateImage(ImageUploadValidationRequest request);
    string GenerateSafeObjectKey(string scope, Guid ownerId, string fileName);
    Task<StorageUploadResult> PrepareUploadAsync(ImageUploadValidationRequest request, CancellationToken cancellationToken = default);
}
