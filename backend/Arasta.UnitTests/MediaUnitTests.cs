using System.Buffers.Binary;
using Arasta.Domain.Media;
using Arasta.Infrastructure.Storage;
using Microsoft.Extensions.Options;

namespace Arasta.UnitTests;

public sealed class MediaUnitTests
{
    [Fact]
    public void MediaSecurityValidator_EnforcesMimeExtensionSizeSvgAndTraversalRules()
    {
        Assert.True(MediaSecurityValidator.ValidateUploadRequest("urun-gorsel.jpg", "image/jpeg", 1024).IsValid);
        Assert.True(MediaSecurityValidator.ValidateUploadRequest("banner.webp", "image/webp", 2048).IsValid);

        // SVG blocked
        Assert.False(MediaSecurityValidator.ValidateUploadRequest("logo.svg", "image/svg+xml", 512).IsValid);
        Assert.False(MediaSecurityValidator.ValidateUploadRequest("logo.svg", "image/png", 512).IsValid);

        // Path traversal blocked
        Assert.False(MediaSecurityValidator.ValidateUploadRequest("../../etc/passwd.png", "image/png", 512).IsValid);
        Assert.False(MediaSecurityValidator.ValidateUploadRequest("folder\\hack.jpg", "image/jpeg", 512).IsValid);

        // Extension/MIME mismatch blocked
        Assert.False(MediaSecurityValidator.ValidateUploadRequest("photo.jpg", "image/png", 512).IsValid);

        // Size limit (>10 MB) blocked
        Assert.False(MediaSecurityValidator.ValidateUploadRequest("huge.png", "image/png", MediaSecurityValidator.MaxImageBytes + 1).IsValid);
        Assert.False(MediaSecurityValidator.ValidateUploadRequest("empty.png", "image/png", 0).IsValid);
    }

    [Fact]
    public void MediaSecurityValidator_VerifiesMagicBytes_AndExtractsPngDimensions()
    {
        var pngBytes = CreateMinimalPng(320, 240);
        var (ok, format, _) = MediaSecurityValidator.ValidateBinarySignature(pngBytes, "image/png");
        Assert.True(ok);
        Assert.Equal("png", format);

        var (w, h) = MediaSecurityValidator.TryReadDimensions(pngBytes, format);
        Assert.Equal(320, w);
        Assert.Equal(240, h);

        // Spoofed bytes claiming to be PNG
        var spoofed = "<script>alert('xss')</script>"u8.ToArray();
        var (spoofOk, _, _) = MediaSecurityValidator.ValidateBinarySignature(spoofed, "image/png");
        Assert.False(spoofOk);
    }

    [Fact]
    public void MediaSecurityValidator_SanitizesFileName_AndGeneratesRandomKey()
    {
        var sanitized = MediaSecurityValidator.SanitizeFileName("İğne Oyası Şal 2026!.JPG");
        Assert.EndsWith(".jpg", sanitized);
        Assert.DoesNotContain(" ", sanitized);

        var ownerId = Guid.NewGuid();
        var key1 = MediaSecurityValidator.GenerateRandomStorageKey("products", ownerId, ".png");
        var key2 = MediaSecurityValidator.GenerateRandomStorageKey("products", ownerId, ".png");
        Assert.StartsWith($"products/{ownerId:N}/", key1);
        Assert.NotEqual(key1, key2);
    }

    [Fact]
    public void MediaStatusTransitions_EnforcesLifecycleRules()
    {
        Assert.True(MediaStatusTransitions.CanTransition(MediaAssetStatus.Pending, MediaAssetStatus.Processing));
        Assert.True(MediaStatusTransitions.CanTransition(MediaAssetStatus.Processing, MediaAssetStatus.Ready));
        Assert.True(MediaStatusTransitions.CanTransition(MediaAssetStatus.Ready, MediaAssetStatus.Archived));
        Assert.True(MediaStatusTransitions.CanTransition(MediaAssetStatus.Archived, MediaAssetStatus.Ready));

        Assert.False(MediaStatusTransitions.CanTransition(MediaAssetStatus.Archived, MediaAssetStatus.Processing));
    }

    [Fact]
    public async Task S3ObjectStorageService_DoesNotReturnFakeUrl_WhenUnconfigured()
    {
        var unconfigured = new S3ObjectStorageService(
            Options.Create(new StorageOptions { Provider = "S3", S3 = new S3StorageOptions() }),
            new DummyHttpClientFactory());

        Assert.False(unconfigured.IsConfigured);
        var presigned = await unconfigured.CreatePresignedUploadAsync("media/test.png", "image/png", 1024, TimeSpan.FromMinutes(10));
        Assert.False(presigned.Supported);
        Assert.Null(presigned.UploadUrl);
        Assert.Equal("object_storage_not_configured", presigned.Status);

        var configured = new S3ObjectStorageService(
            Options.Create(new StorageOptions
            {
                Provider = "S3",
                S3 = new S3StorageOptions
                {
                    Endpoint = "https://s3.eu-central-1.amazonaws.com",
                    Region = "eu-central-1",
                    Bucket = "arasta-test-bucket",
                    AccessKey = "AKIA_TEST_KEY",
                    SecretKey = "TEST_SECRET_KEY"
                }
            }),
            new DummyHttpClientFactory());

        Assert.True(configured.IsConfigured);
        var okPresigned = await configured.CreatePresignedUploadAsync("media/test.png", "image/png", 1024, TimeSpan.FromMinutes(10));
        Assert.True(okPresigned.Supported);
        Assert.Contains("X-Amz-Algorithm=AWS4-HMAC-SHA256", okPresigned.UploadUrl);
        Assert.Contains("X-Amz-Signature=", okPresigned.UploadUrl);
    }

    private static byte[] CreateMinimalPng(int width, int height)
    {
        var bytes = new byte[28];
        // PNG signature
        bytes[0] = 0x89; bytes[1] = 0x50; bytes[2] = 0x4E; bytes[3] = 0x47;
        bytes[4] = 0x0D; bytes[5] = 0x0A; bytes[6] = 0x1A; bytes[7] = 0x0A;
        // IHDR length & chunk type
        BinaryPrimitives.WriteInt32BigEndian(bytes.AsSpan(8, 4), 13);
        bytes[12] = (byte)'I'; bytes[13] = (byte)'H'; bytes[14] = (byte)'D'; bytes[15] = (byte)'R';
        BinaryPrimitives.WriteInt32BigEndian(bytes.AsSpan(16, 4), width);
        BinaryPrimitives.WriteInt32BigEndian(bytes.AsSpan(20, 4), height);
        return bytes;
    }

    private sealed class DummyHttpClientFactory : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new();
    }
}
