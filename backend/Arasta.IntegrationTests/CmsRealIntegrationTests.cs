using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Arasta.Application.Auth;
using Arasta.Application.Cms;
using Arasta.Domain.Cms;
using Arasta.Domain.Common;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Cms;
using Arasta.Infrastructure.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Arasta.IntegrationTests;

public sealed class CmsRealIntegrationTests : IClassFixture<RealPostgresApiFactory>
{
    private readonly RealPostgresApiFactory _factory;
    private readonly HttpClient _client;

    public CmsRealIntegrationTests(RealPostgresApiFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task CmsContent_Lifecycle_Rbac_DraftIsolation_Revisions_Rollback_And_Audit_Work()
    {
        var runTag = Guid.NewGuid().ToString("N")[..8];
        var editorId = await SeedUserAsync($"cms.editor.{runTag}@arasta-test.org.tr", "ArastaTest123", UserType.Admin, AdminRoleIds.ContentEditor);
        var customerId = await SeedUserAsync($"cms.cust.{runTag}@arasta-test.org.tr", "ArastaTest123", UserType.Customer, null);
        Guid? contentId = null;

        try
        {
            var editorToken = await LoginAndGetAccessTokenAsync($"cms.editor.{runTag}@arasta-test.org.tr", "ArastaTest123");
            var customerToken = await LoginAndGetAccessTokenAsync($"cms.cust.{runTag}@arasta-test.org.tr", "ArastaTest123");

            // 1. RBAC: Customer cannot create CMS content (403)
            var forbiddenReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/admin/cms/content")
            {
                Content = JsonContent.Create(new CreateContentItemRequest(
                    CmsContentType.Story, $"Yetkisiz İçerik {runTag}", null, "Özet", "Gövde", null, null, null, null, null))
            };
            forbiddenReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", customerToken);
            var forbiddenRes = await _client.SendAsync(forbiddenReq);
            Assert.Equal(HttpStatusCode.Forbidden, forbiddenRes.StatusCode);

            // 2. ContentEditor creates Draft content item
            var slug = $"cms-hikaye-{runTag}";
            var createReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/admin/cms/content")
            {
                Content = JsonContent.Create(new CreateContentItemRequest(
                    CmsContentType.Story,
                    $"Nallıhan İpeği Hikâyesi {runTag}",
                    slug,
                    "İlk özet",
                    "İlk yayınlanacak gövde metni.",
                    "media/cover-1.jpg",
                    "Ustaların Hikâyesi",
                    "[\"ipek\",\"nallihan\"]",
                    "{\"readTime\":\"5 dk\"}",
                    "İlk taslak"))
            };
            createReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", editorToken);
            var createRes = await _client.SendAsync(createReq);
            Assert.Equal(HttpStatusCode.Created, createRes.StatusCode);
            var created = await createRes.Content.ReadFromJsonAsync<ContentItemDetailDto>();
            Assert.NotNull(created);
            contentId = created!.Id;
            Assert.Equal("Draft", created.Status);
            Assert.Equal(1, created.CurrentRevisionNumber);
            Assert.Null(created.PublishedRevisionId);

            // 3. Duplicate slug rejected (422)
            var dupReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/admin/cms/content")
            {
                Content = JsonContent.Create(new CreateContentItemRequest(
                    CmsContentType.Story, "Başka Başlık", slug, "Özet", "Gövde", null, null, null, null, null))
            };
            dupReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", editorToken);
            var dupRes = await _client.SendAsync(dupReq);
            Assert.Equal(HttpStatusCode.UnprocessableEntity, dupRes.StatusCode);

            // 4. Draft is NOT visible on public API (404)
            var publicDraftRes = await _client.GetAsync($"/api/v1/public/cms/content/{slug}");
            Assert.Equal(HttpStatusCode.NotFound, publicDraftRes.StatusCode);

            // 5. Invalid jump Draft -> Published rejected (422)
            var invalidTransitionRes = await PostTransitionAsync(editorToken, contentId.Value, CmsContentStatus.Published, "Atlama denemesi");
            Assert.Equal(HttpStatusCode.UnprocessableEntity, invalidTransitionRes.StatusCode);

            // 6. ContentEditor cannot Reject (lacks reject permission -> 403)
            await PostTransitionAsync(editorToken, contentId.Value, CmsContentStatus.InReview, "İncelemeye gönderildi");
            var rejectByEditor = await PostTransitionAsync(editorToken, contentId.Value, CmsContentStatus.Rejected, "Editör reddi");
            Assert.Equal(HttpStatusCode.Forbidden, rejectByEditor.StatusCode);

            // 7. Approve and Publish
            var approveRes = await PostTransitionAsync(editorToken, contentId.Value, CmsContentStatus.Approved, "Onaylandı");
            Assert.Equal(HttpStatusCode.OK, approveRes.StatusCode);
            var publishRes = await PostTransitionAsync(editorToken, contentId.Value, CmsContentStatus.Published, "Yayına alındı");
            Assert.Equal(HttpStatusCode.OK, publishRes.StatusCode);
            var publishedDetail = await publishRes.Content.ReadFromJsonAsync<ContentItemDetailDto>();
            Assert.NotNull(publishedDetail?.PublishedRevisionId);

            // 8. Public API now returns published v1
            var publicV1Res = await _client.GetAsync($"/api/v1/public/cms/content/{slug}");
            Assert.Equal(HttpStatusCode.OK, publicV1Res.StatusCode);
            var publicV1 = await publicV1Res.Content.ReadFromJsonAsync<PublicContentItemDto>();
            Assert.NotNull(publicV1);
            Assert.Equal($"Nallıhan İpeği Hikâyesi {runTag}", publicV1!.Title);

            // 9. Edit published content -> creates Rev #2, public API still serves Rev #1 until re-published
            var updateReq = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/admin/cms/content/{contentId.Value}")
            {
                Content = JsonContent.Create(new UpdateContentItemRequest(
                    $"Güncellenmiş Taslak Başlık v2 {runTag}",
                    slug,
                    "Güncel özet v2",
                    "Güncel gövde v2",
                    "media/cover-2.jpg",
                    "Ustaların Hikâyesi",
                    "[\"ipek\"]",
                    "{\"readTime\":\"6 dk\"}",
                    "v2 taslak düzenlemesi",
                    publishedDetail!.RowVersion))
            };
            updateReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", editorToken);
            var updateRes = await _client.SendAsync(updateReq);
            Assert.Equal(HttpStatusCode.OK, updateRes.StatusCode);
            var updated = await updateRes.Content.ReadFromJsonAsync<ContentItemDetailDto>();
            Assert.Equal(2, updated!.CurrentRevisionNumber);
            Assert.Equal(publishedDetail.PublishedRevisionId, updated.PublishedRevisionId);

            var publicStillV1 = await _client.GetFromJsonAsync<PublicContentItemDto>($"/api/v1/public/cms/content/{slug}");
            Assert.Equal($"Nallıhan İpeği Hikâyesi {runTag}", publicStillV1!.Title);

            // 10. Revisions list & Rollback to Rev #1 -> creates Rev #3
            var revReq = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/admin/cms/content/{contentId.Value}/revisions");
            revReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", editorToken);
            var revRes = await _client.SendAsync(revReq);
            Assert.Equal(HttpStatusCode.OK, revRes.StatusCode);
            var revisions = await revRes.Content.ReadFromJsonAsync<List<ContentRevisionDto>>();
            Assert.NotNull(revisions);
            Assert.Equal(2, revisions!.Count);
            var rev1 = revisions.Single(r => r.RevisionNumber == 1);

            var rollbackReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/cms/content/{contentId.Value}/rollback")
            {
                Content = JsonContent.Create(new RollbackContentRevisionRequest(rev1.Id, "v1 sürümüne geri dönüldü"))
            };
            rollbackReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", editorToken);
            var rollbackRes = await _client.SendAsync(rollbackReq);
            Assert.Equal(HttpStatusCode.OK, rollbackRes.StatusCode);
            var rolledBack = await rollbackRes.Content.ReadFromJsonAsync<ContentItemDetailDto>();
            Assert.Equal(3, rolledBack!.CurrentRevisionNumber);
            Assert.Equal($"Nallıhan İpeği Hikâyesi {runTag}", rolledBack.Title);

            // 11. Verify AuditLog written for ContentItem
            using var scope = _factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();
            var auditCount = await db.AuditLogs
                .AsNoTracking()
                .CountAsync(a => a.Entity == "ContentItem" && a.EntityId == contentId.Value.ToString());
            Assert.True(auditCount >= 4);
        }
        finally
        {
            await CleanupAsync(contentId, null, [editorId, customerId]);
        }
    }

    [Fact]
    public async Task CmsPages_Sections_XssValidation_And_ScheduledPublisher_Work()
    {
        var runTag = Guid.NewGuid().ToString("N")[..8];
        var editorId = await SeedUserAsync($"cms.page.{runTag}@arasta-test.org.tr", "ArastaTest123", UserType.Admin, AdminRoleIds.ContentEditor);
        Guid? pageId = null;

        try
        {
            var editorToken = await LoginAndGetAccessTokenAsync($"cms.page.{runTag}@arasta-test.org.tr", "ArastaTest123");
            var pageSlug = $"cms-anasayfa-{runTag}";

            // 1. Unsafe script in Section ContentDataJson is rejected (400)
            var unsafePageReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/admin/cms/pages")
            {
                Content = JsonContent.Create(new CreateContentPageRequest(
                    "Ana Sayfa", pageSlug, "Açıklama", null,
                    [
                        new UpsertContentSectionRequest(
                            null, CmsSectionType.Hero, "Hero", 0, true,
                            "{}", "{\"html\":\"<script>alert(1)</script>\"}")
                    ]))
            };
            unsafePageReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", editorToken);
            var unsafePageRes = await _client.SendAsync(unsafePageReq);
            Assert.Equal(HttpStatusCode.BadRequest, unsafePageRes.StatusCode);

            // 2. Create valid page with active & inactive sections
            var pageReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/admin/cms/pages")
            {
                Content = JsonContent.Create(new CreateContentPageRequest(
                    $"Ana Sayfa {runTag}", pageSlug, "Bölüm tabanlı vitrin", null,
                    [
                        new UpsertContentSectionRequest(
                            null, CmsSectionType.Hero, "Hero Bölümü", 1, true,
                            "{\"layout\":\"full\"}", "{\"headline\":\"Anadolu El Sanatları\"}"),
                        new UpsertContentSectionRequest(
                            null, CmsSectionType.FeaturedCollections, "Gizli Bölüm", 2, false,
                            "{}", "{\"collectionIds\":[]}")
                    ]))
            };
            pageReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", editorToken);
            var pageRes = await _client.SendAsync(pageReq);
            Assert.Equal(HttpStatusCode.Created, pageRes.StatusCode);
            var page = await pageRes.Content.ReadFromJsonAsync<ContentPageDto>();
            Assert.NotNull(page);
            pageId = page!.Id;

            // 3. Move page to Approved -> Scheduled, then trigger CmsScheduledPublisher
            await PostPageTransitionAsync(editorToken, pageId.Value, CmsContentStatus.InReview, null);
            await PostPageTransitionAsync(editorToken, pageId.Value, CmsContentStatus.Approved, null);
            var scheduleAt = DateTimeOffset.UtcNow.AddMinutes(5);
            var schedRes = await PostPageTransitionAsync(editorToken, pageId.Value, CmsContentStatus.Scheduled, scheduleAt);
            Assert.Equal(HttpStatusCode.OK, schedRes.StatusCode);

            // Not yet published -> public 404
            Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync($"/api/v1/public/cms/pages/{pageSlug}")).StatusCode);

            using (var scope = _factory.Services.CreateScope())
            {
                var publisher = scope.ServiceProvider.GetRequiredService<CmsScheduledPublisher>();
                var publishedCount = await publisher.PublishDueScheduledAsync(scheduleAt.AddSeconds(5));
                Assert.True(publishedCount >= 1);
            }

            // Now published -> public returns only active section
            var publicPageRes = await _client.GetAsync($"/api/v1/public/cms/pages/{pageSlug}");
            Assert.Equal(HttpStatusCode.OK, publicPageRes.StatusCode);
            var publicPage = await publicPageRes.Content.ReadFromJsonAsync<PublicContentPageDto>();
            Assert.NotNull(publicPage);
            Assert.Single(publicPage!.Sections);
            Assert.Equal("Hero Bölümü", publicPage.Sections[0].Title);
        }
        finally
        {
            await CleanupAsync(null, pageId, [editorId]);
        }
    }

    private async Task<HttpResponseMessage> PostTransitionAsync(string token, Guid id, CmsContentStatus next, string? reason)
    {
        var req = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/cms/content/{id}/transition")
        {
            Content = JsonContent.Create(new TransitionContentStatusRequest(next, reason, null))
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return await _client.SendAsync(req);
    }

    private async Task<HttpResponseMessage> PostPageTransitionAsync(string token, Guid id, CmsContentStatus next, DateTimeOffset? scheduledAtUtc)
    {
        var req = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/cms/pages/{id}/transition")
        {
            Content = JsonContent.Create(new TransitionContentStatusRequest(next, "Test geçişi", scheduledAtUtc))
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return await _client.SendAsync(req);
    }

    private async Task<Guid> SeedUserAsync(string email, string password, UserType userType, string? adminRoleId)
    {
        using var scope = _factory.Services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FullName = $"CMS Test {userType}",
            UserType = userType,
            AdminRoleId = adminRoleId,
            AccountStatus = AccountStatus.Active,
            IsActive = true
        };
        var result = await userManager.CreateAsync(user, password);
        Assert.True(result.Succeeded, string.Join(", ", result.Errors.Select(e => e.Description)));
        return user.Id;
    }

    private async Task<string> LoginAndGetAccessTokenAsync(string email, string password)
    {
        var res = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var payload = await res.Content.ReadFromJsonAsync<AuthTokenResponse>();
        Assert.NotNull(payload);
        return payload!.AccessToken;
    }

    private async Task CleanupAsync(Guid? contentItemId, Guid? pageId, IEnumerable<Guid> userIds)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ArastaDbContext>();

        if (pageId.HasValue)
        {
            var page = await db.ContentPages.FirstOrDefaultAsync(p => p.Id == pageId.Value);
            if (page is not null)
            {
                db.ContentPages.Remove(page);
            }
        }

        if (contentItemId.HasValue)
        {
            var pubs = await db.ContentPublications.Where(p => p.ContentItemId == contentItemId.Value).ToListAsync();
            db.ContentPublications.RemoveRange(pubs);

            var item = await db.ContentItems.FirstOrDefaultAsync(c => c.Id == contentItemId.Value);
            if (item is not null)
            {
                db.ContentItems.Remove(item);
            }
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
