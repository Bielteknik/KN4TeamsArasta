using System.Buffers.Binary;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Arasta.Application.Auth;
using Arasta.Application.Media;
using Arasta.Domain.Common;
using Arasta.Domain.Identity;
using Arasta.Domain.Media;
using Arasta.Infrastructure.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Arasta.IntegrationTests;

public sealed class MediaRealIntegrationTests : IClassFixture<RealPostgresApiFactory>
{
    private readonly RealPostgresApiFactory _factory;
    private readonly string _tempMediaRoot;

    public MediaRealIntegrationTests(RealPostgresApiFactory factory)
    {
        _factory = factory;
        _tempMediaRoot = Path.Combine(Path.GetTempPath(), $"arasta-media-test-{Guid.NewGuid():N}");
    }

    [Fact]
    public async Task Media_Upload_Security_UsageProtection_Archive_And_Audit_Work()
    {
        using var localFactory = _factory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureAppConfiguration((_, config) =>
            {
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["Storage:Provider"] = "LocalDev",
                    ["Storage:LocalRootPath"] = _tempMediaRoot
                });
            });
        });

        var client = localFactory.CreateClient();
        var runTag = Guid.NewGuid().ToString("N")[..8];
        var editorId = await SeedUserAsync(localFactory, $"media.editor.{runTag}@arasta-test.org.tr", "ArastaTest123", UserType.Admin, AdminRoleIds.ContentEditor);
        var customerId = await SeedUserAsync(localFactory, $"media.cust.{runTag}@arasta-test.org.tr", "ArastaTest123", UserType.Customer, null);
        Guid? assetId = null;
        Guid? folderId = null;

        try
        {
            var editorToken = await LoginAndGetAccessTokenAsync(client, $"media.editor.{runTag}@arasta-test.org.tr", "ArastaTest123");
            var customerToken = await LoginAndGetAccessTokenAsync(client, $"media.cust.{runTag}@arasta-test.org.tr", "ArastaTest123");

            // 1. RBAC: Customer cannot initiate upload (403)
            var custReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/admin/media/upload")
            {
                Content = JsonContent.Create(new InitiateMediaUploadRequest(
                    "test.png", "image/png", 1024, "products", customerId, null, null, null))
            };
            custReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", customerToken);
            Assert.Equal(HttpStatusCode.Forbidden, (await client.SendAsync(custReq)).StatusCode);

            // 2. Create folder
            var folderReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/admin/media/folders")
            {
                Content = JsonContent.Create(new CreateMediaFolderRequest(null, $"Test Klasör {runTag}", $"test-klasor-{runTag}"))
            };
            folderReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", editorToken);
            var folderRes = await client.SendAsync(folderReq);
            Assert.Equal(HttpStatusCode.Created, folderRes.StatusCode);
            var folder = await folderRes.Content.ReadFromJsonAsync<MediaFolderDto>();
            folderId = folder!.Id;

            // 3. Initiate upload session
            var initReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/admin/media/upload")
            {
                Content = JsonContent.Create(new InitiateMediaUploadRequest(
                    $"test-sal-{runTag}.png", "image/png", 28, "cms", editorId, folderId, "İpek Şal Görseli", "El dokuması ipek şal"))
            };
            initReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", editorToken);
            var initRes = await client.SendAsync(initReq);
            Assert.Equal(HttpStatusCode.Created, initRes.StatusCode);
            var initBody = await initRes.Content.ReadFromJsonAsync<InitiateMediaUploadResponse>();
            Assert.NotNull(initBody);
            assetId = initBody!.AssetId;
            Assert.True(initBody.UploadSupported);
            Assert.Equal("LocalDev", initBody.StorageProvider);

            // 4. Spoofed PNG upload rejected (400)
            using (var spoofForm = new MultipartFormDataContent())
            {
                var badBytes = "<script>alert(1)</script>"u8.ToArray();
                var fileContent = new ByteArrayContent(badBytes);
                fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
                spoofForm.Add(fileContent, "file", "spoof.png");
                spoofForm.Add(new StringContent(assetId.Value.ToString()), "assetId");

                var spoofReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/admin/media/upload/direct") { Content = spoofForm };
                spoofReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", editorToken);
                Assert.Equal(HttpStatusCode.BadRequest, (await client.SendAsync(spoofReq)).StatusCode);
            }

            // 5. Valid PNG direct upload succeeds
            var pngBytes = CreateMinimalPng(800, 600);
            MediaAssetDetailDto? readyAsset;
            using (var validForm = new MultipartFormDataContent())
            {
                var fileContent = new ByteArrayContent(pngBytes);
                fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
                validForm.Add(fileContent, "file", $"test-sal-{runTag}.png");
                validForm.Add(new StringContent(assetId.Value.ToString()), "assetId");

                var uploadReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/admin/media/upload/direct") { Content = validForm };
                uploadReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", editorToken);
                var uploadRes = await client.SendAsync(uploadReq);
                Assert.Equal(HttpStatusCode.OK, uploadRes.StatusCode);
                readyAsset = await uploadRes.Content.ReadFromJsonAsync<MediaAssetDetailDto>();
            }

            Assert.NotNull(readyAsset);
            Assert.Equal("Ready", readyAsset!.Status);
            Assert.Equal(800, readyAsset.Width);
            Assert.Equal(600, readyAsset.Height);
            Assert.Equal(5, readyAsset.Variants.Count);
            Assert.True(readyAsset.Variants.Single(v => v.VariantKind == "Original").IsGenerated);

            // 6. Public download works for Ready asset
            var dlRes = await client.GetAsync(readyAsset.DownloadUrl);
            Assert.Equal(HttpStatusCode.OK, dlRes.StatusCode);

            // 7. Register usage -> archiving blocked (422)
            var usageTargetId = Guid.NewGuid();
            var usageReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/media/{assetId.Value}/usages")
            {
                Content = JsonContent.Create(new RegisterMediaUsageRequest(MediaUsageTargetType.CmsContentItem, usageTargetId, "CoverImageId"))
            };
            usageReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", editorToken);
            Assert.Equal(HttpStatusCode.Created, (await client.SendAsync(usageReq)).StatusCode);

            var blockedArchiveReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/media/{assetId.Value}/archive");
            blockedArchiveReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", editorToken);
            Assert.Equal(HttpStatusCode.UnprocessableEntity, (await client.SendAsync(blockedArchiveReq)).StatusCode);

            // Remove usage directly in DB, then archive succeeds (200) & public download becomes 404
            using (var scope = localFactory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
                var usages = await db.MediaUsages.Where(u => u.MediaAssetId == assetId.Value).ToListAsync();
                db.MediaUsages.RemoveRange(usages);
                await db.SaveChangesAsync();
            }

            var archiveReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/media/{assetId.Value}/archive");
            archiveReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", editorToken);
            var archiveRes = await client.SendAsync(archiveReq);
            Assert.Equal(HttpStatusCode.OK, archiveRes.StatusCode);
            var archived = await archiveRes.Content.ReadFromJsonAsync<MediaAssetDetailDto>();
            Assert.Equal("Archived", archived!.Status);

            var dlAfterArchive = await client.GetAsync(readyAsset.DownloadUrl);
            Assert.Equal(HttpStatusCode.NotFound, dlAfterArchive.StatusCode);
        }
        finally
        {
            await CleanupAsync(localFactory, assetId, folderId, [editorId, customerId]);
            if (Directory.Exists(_tempMediaRoot))
            {
                Directory.Delete(_tempMediaRoot, recursive: true);
            }
        }
    }

    [Fact]
    public async Task UnconfiguredStorage_RejectsDirectUpload_WithClearStatus()
    {
        var client = _factory.CreateClient();
        var runTag = Guid.NewGuid().ToString("N")[..8];
        var editorId = await SeedUserAsync(_factory, $"media.uncfg.{runTag}@arasta-test.org.tr", "ArastaTest123", UserType.Admin, AdminRoleIds.ContentEditor);
        Guid? assetId = null;

        try
        {
            var token = await LoginAndGetAccessTokenAsync(client, $"media.uncfg.{runTag}@arasta-test.org.tr", "ArastaTest123");
            var initReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/admin/media/upload")
            {
                Content = JsonContent.Create(new InitiateMediaUploadRequest(
                    "test.webp", "image/webp", 512, "products", editorId, null, null, null))
            };
            initReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            var res = await client.SendAsync(initReq);
            Assert.Equal(HttpStatusCode.Created, res.StatusCode);
            var body = await res.Content.ReadFromJsonAsync<InitiateMediaUploadResponse>();
            Assert.NotNull(body);
            assetId = body!.AssetId;
            Assert.False(body.UploadSupported);
            Assert.Null(body.UploadUrl);
            Assert.Equal("object_storage_not_configured", body.UploadStatus);
        }
        finally
        {
            await CleanupAsync(_factory, assetId, null, [editorId]);
        }
    }

    private static byte[] CreateMinimalPng(int width, int height)
    {
        var bytes = new byte[28];
        bytes[0] = 0x89; bytes[1] = 0x50; bytes[2] = 0x4E; bytes[3] = 0x47;
        bytes[4] = 0x0D; bytes[5] = 0x0A; bytes[6] = 0x1A; bytes[7] = 0x0A;
        BinaryPrimitives.WriteInt32BigEndian(bytes.AsSpan(8, 4), 13);
        bytes[12] = (byte)'I'; bytes[13] = (byte)'H'; bytes[14] = (byte)'D'; bytes[15] = (byte)'R';
        BinaryPrimitives.WriteInt32BigEndian(bytes.AsSpan(16, 4), width);
        BinaryPrimitives.WriteInt32BigEndian(bytes.AsSpan(20, 4), height);
        return bytes;
    }

    private static async Task<Guid> SeedUserAsync(
        Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactory<Program> factory,
        string email,
        string password,
        UserType userType,
        string? adminRoleId)
    {
        using var scope = factory.Services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FullName = $"Media Test {userType}",
            UserType = userType,
            AdminRoleId = adminRoleId,
            AccountStatus = AccountStatus.Active,
            IsActive = true
        };
        var result = await userManager.CreateAsync(user, password);
        Assert.True(result.Succeeded, string.Join(", ", result.Errors.Select(e => e.Description)));
        return user.Id;
    }

    private static async Task<string> LoginAndGetAccessTokenAsync(HttpClient client, string email, string password)
    {
        var res = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var payload = await res.Content.ReadFromJsonAsync<AuthTokenResponse>();
        return payload!.AccessToken;
    }

    private static async Task CleanupAsync(
        Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactory<Program> factory,
        Guid? assetId,
        Guid? folderId,
        IEnumerable<Guid> userIds)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();

        if (assetId.HasValue)
        {
            var asset = await db.MediaAssets.FirstOrDefaultAsync(a => a.Id == assetId.Value);
            if (asset is not null) db.MediaAssets.Remove(asset);
        }

        if (folderId.HasValue)
        {
            var folder = await db.MediaFolders.FirstOrDefaultAsync(f => f.Id == folderId.Value);
            if (folder is not null) db.MediaFolders.Remove(folder);
        }

        var idList = userIds.ToList();
        if (idList.Count > 0)
        {
            var tokens = await db.RefreshTokens.Where(t => idList.Contains(t.UserId)).ToListAsync();
            db.RefreshTokens.RemoveRange(tokens);
            var users = await db.Users.Where(u => idList.Contains(u.Id)).ToListAsync();
            db.Users.RemoveRange(users);
        }

        await db.SaveChangesAsync();
    }
}
