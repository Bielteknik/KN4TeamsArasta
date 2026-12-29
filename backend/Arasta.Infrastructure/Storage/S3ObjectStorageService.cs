using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using Arasta.Application.Storage;
using Arasta.Domain.Media;
using Microsoft.Extensions.Options;

namespace Arasta.Infrastructure.Storage;

public sealed class S3ObjectStorageService(
    IOptions<StorageOptions> options,
    IHttpClientFactory httpClientFactory) : IObjectStorageService
{
    private readonly S3StorageOptions _s3 = options.Value.S3;

    public string ProviderName => "S3";

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(_s3.Endpoint) &&
        !string.IsNullOrWhiteSpace(_s3.Bucket) &&
        !string.IsNullOrWhiteSpace(_s3.AccessKey) &&
        !string.IsNullOrWhiteSpace(_s3.SecretKey);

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
        if (!IsConfigured)
        {
            return Task.FromResult(new StorageUploadResult(
                Uploaded: false,
                Status: "object_storage_not_configured",
                ObjectKey: key,
                Detail: "S3 kimlik bilgileri yapılandırılmadığı için yükleme başlatılamadı."));
        }

        return Task.FromResult(new StorageUploadResult(
            Uploaded: false,
            Status: "ready_for_presigned_upload",
            ObjectKey: key,
            Detail: "S3 presigned upload URL üretimi için hazır."));
    }

    public Task<PresignedUploadResult> CreatePresignedUploadAsync(
        string storageKey,
        string contentType,
        long fileSize,
        TimeSpan ttl,
        CancellationToken cancellationToken = default)
    {
        var expiresAt = DateTimeOffset.UtcNow.Add(ttl);
        if (!IsConfigured)
        {
            return Task.FromResult(new PresignedUploadResult(
                Supported: false,
                Status: "object_storage_not_configured",
                UploadUrl: null,
                StorageKey: storageKey,
                ExpiresAtUtc: expiresAt,
                Detail: "S3 AccessKey/SecretKey/Bucket/Endpoint yapılandırılmadığı için presigned URL üretilmedi."));
        }

        var presignedUrl = GenerateSigV4PresignedUrl("PUT", storageKey, ttl);
        return Task.FromResult(new PresignedUploadResult(
            Supported: true,
            Status: "presigned_url_ready",
            UploadUrl: presignedUrl,
            StorageKey: storageKey,
            ExpiresAtUtc: expiresAt,
            Detail: "S3 SigV4 presigned PUT URL üretildi."));
    }

    public string? CreatePresignedDownloadUrl(string storageKey, TimeSpan ttl)
        => IsConfigured ? GenerateSigV4PresignedUrl("GET", storageKey, ttl) : null;

    public async Task<bool> PutObjectAsync(string storageKey, byte[] data, string contentType, CancellationToken cancellationToken = default)
    {
        if (!IsConfigured) return false;
        var url = GenerateSigV4PresignedUrl("PUT", storageKey, TimeSpan.FromMinutes(5));
        using var client = httpClientFactory.CreateClient("S3Storage");
        using var content = new ByteArrayContent(data);
        content.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        var response = await client.PutAsync(url, content, cancellationToken);
        return response.IsSuccessStatusCode;
    }

    public async Task<byte[]?> GetObjectAsync(string storageKey, CancellationToken cancellationToken = default)
    {
        if (!IsConfigured) return null;
        var url = GenerateSigV4PresignedUrl("GET", storageKey, TimeSpan.FromMinutes(5));
        using var client = httpClientFactory.CreateClient("S3Storage");
        var response = await client.GetAsync(url, cancellationToken);
        if (!response.IsSuccessStatusCode) return null;
        return await response.Content.ReadAsByteArrayAsync(cancellationToken);
    }

    public async Task<bool> DeleteObjectAsync(string storageKey, CancellationToken cancellationToken = default)
    {
        if (!IsConfigured) return false;
        var url = GenerateSigV4PresignedUrl("DELETE", storageKey, TimeSpan.FromMinutes(5));
        using var client = httpClientFactory.CreateClient("S3Storage");
        var response = await client.DeleteAsync(url, cancellationToken);
        return response.IsSuccessStatusCode;
    }

    private string GenerateSigV4PresignedUrl(string httpMethod, string storageKey, TimeSpan ttl)
    {
        var baseUri = new Uri(_s3.Endpoint.TrimEnd('/'));
        var host = baseUri.IsDefaultPort ? baseUri.Host : $"{baseUri.Host}:{baseUri.Port}";
        var escapedKey = string.Join('/', storageKey.TrimStart('/').Split('/').Select(Uri.EscapeDataString));
        var canonicalUri = _s3.ForcePathStyle ? $"/{_s3.Bucket}/{escapedKey}" : $"/{escapedKey}";

        var now = DateTimeOffset.UtcNow;
        var dateStamp = now.ToString("yyyyMMdd");
        var amzDate = now.ToString("yyyyMMddTHHmmssZ");
        var expiresSeconds = Math.Clamp((int)ttl.TotalSeconds, 60, 604800);
        var credentialScope = $"{dateStamp}/{_s3.Region}/s3/aws4_request";

        var queryParams = new SortedDictionary<string, string>(StringComparer.Ordinal)
        {
            ["X-Amz-Algorithm"] = "AWS4-HMAC-SHA256",
            ["X-Amz-Credential"] = $"{_s3.AccessKey}/{credentialScope}",
            ["X-Amz-Date"] = amzDate,
            ["X-Amz-Expires"] = expiresSeconds.ToString(),
            ["X-Amz-SignedHeaders"] = "host"
        };

        var canonicalQuery = string.Join('&', queryParams.Select(kvp =>
            $"{Uri.EscapeDataString(kvp.Key)}={Uri.EscapeDataString(kvp.Value)}"));

        var canonicalRequest = string.Join('\n',
            httpMethod,
            canonicalUri,
            canonicalQuery,
            $"host:{host}\n",
            "host",
            "UNSIGNED-PAYLOAD");

        var hashBytes = SHA256.HashData(Encoding.UTF8.GetBytes(canonicalRequest));
        var stringToSign = string.Join('\n',
            "AWS4-HMAC-SHA256",
            amzDate,
            credentialScope,
            Convert.ToHexString(hashBytes).ToLowerInvariant());

        var kDate = HmacSha256(Encoding.UTF8.GetBytes($"AWS4{_s3.SecretKey}"), dateStamp);
        var kRegion = HmacSha256(kDate, _s3.Region);
        var kService = HmacSha256(kRegion, "s3");
        var kSigning = HmacSha256(kService, "aws4_request");
        var signature = Convert.ToHexString(HmacSha256(kSigning, stringToSign)).ToLowerInvariant();

        var schemeAndHost = _s3.ForcePathStyle
            ? $"{baseUri.Scheme}://{host}"
            : $"{baseUri.Scheme}://{_s3.Bucket}.{host}";

        return $"{schemeAndHost}{canonicalUri}?{canonicalQuery}&X-Amz-Signature={signature}";
    }

    private static byte[] HmacSha256(byte[] key, string data)
    {
        using var hmac = new HMACSHA256(key);
        return hmac.ComputeHash(Encoding.UTF8.GetBytes(data));
    }
}
