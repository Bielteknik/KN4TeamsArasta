using Arasta.Domain.Catalog;
using Arasta.Domain.Cms;

namespace Arasta.UnitTests;

public sealed class CmsUnitTests
{
    [Fact]
    public void CmsContentTransitions_AllowsValidWorkflow_AndRejectsInvalidJumps()
    {
        // Valid forward transitions
        Assert.True(CmsContentTransitions.CanTransition(CmsContentStatus.Draft, CmsContentStatus.InReview));
        Assert.True(CmsContentTransitions.CanTransition(CmsContentStatus.InReview, CmsContentStatus.Approved));
        Assert.True(CmsContentTransitions.CanTransition(CmsContentStatus.Approved, CmsContentStatus.Published));
        Assert.True(CmsContentTransitions.CanTransition(CmsContentStatus.Approved, CmsContentStatus.Scheduled));
        Assert.True(CmsContentTransitions.CanTransition(CmsContentStatus.Scheduled, CmsContentStatus.Published));
        Assert.True(CmsContentTransitions.CanTransition(CmsContentStatus.Published, CmsContentStatus.Archived));
        Assert.True(CmsContentTransitions.CanTransition(CmsContentStatus.InReview, CmsContentStatus.Rejected));
        Assert.True(CmsContentTransitions.CanTransition(CmsContentStatus.Rejected, CmsContentStatus.Draft));
        Assert.True(CmsContentTransitions.CanTransition(CmsContentStatus.Archived, CmsContentStatus.Draft));

        // Invalid jumps
        Assert.False(CmsContentTransitions.CanTransition(CmsContentStatus.Draft, CmsContentStatus.Published));
        Assert.False(CmsContentTransitions.CanTransition(CmsContentStatus.Draft, CmsContentStatus.Scheduled));
        Assert.False(CmsContentTransitions.CanTransition(CmsContentStatus.Rejected, CmsContentStatus.Published));
        Assert.False(CmsContentTransitions.CanTransition(CmsContentStatus.Archived, CmsContentStatus.Published));
    }

    [Fact]
    public void CmsContentValidator_RejectsUnsafeMarkup_AndInvalidJson()
    {
        // Valid JSON object & array
        Assert.True(CmsContentValidator.ValidateJsonObject("{\"theme\":\"warm\",\"limit\":6}", "SettingsJson").IsValid);
        Assert.True(CmsContentValidator.ValidateJsonArray("[\"ipek\",\"zanaat\"]", "TagsJson").IsValid);

        // Invalid JSON
        Assert.False(CmsContentValidator.ValidateJsonObject("{invalid-json", "SettingsJson").IsValid);
        Assert.False(CmsContentValidator.ValidateJsonObject("[\"array-not-object\"]", "SettingsJson").IsValid);
        Assert.False(CmsContentValidator.ValidateJsonArray("{\"object\":true}", "TagsJson").IsValid);

        // Script / XSS attempts inside text and nested JSON
        Assert.False(CmsContentValidator.ValidateTextField("<script>alert(1)</script>", "Content").IsValid);
        Assert.False(CmsContentValidator.ValidateTextField("Merhaba <iframe src='x'></iframe>", "Summary").IsValid);
        Assert.False(CmsContentValidator.ValidateJsonObject("{\"ctaUrl\":\"javascript:alert(1)\"}", "ContentDataJson").IsValid);
        Assert.False(CmsContentValidator.ValidateJsonObject("{\"nested\":{\"html\":\"<img onerror=alert(1)>\"}}", "ContentDataJson").IsValid);
    }

    [Fact]
    public void SlugHelper_NormalizesTurkishCharactersConsistently()
    {
        var slug1 = SlugHelper.Normalize("İğne Ucunda Bir Ömür: Nallıhan İpeği");
        var slug2 = SlugHelper.Normalize("  İĞNE UCUNDA BİR ÖMÜR: NALLIHAN İPEĞİ  ");

        Assert.Equal("igne-ucunda-bir-omur-nallihan-ipegi", slug1);
        Assert.Equal(slug1, slug2);
    }

    [Fact]
    public void ContentItem_SupportsSeparateDraftAndPublishedRevisions()
    {
        var rev1 = new ContentRevision
        {
            Id = Guid.NewGuid(),
            RevisionNumber = 1,
            Title = "Yayındaki Başlık",
            Summary = "Özet v1",
            Content = "İçerik v1"
        };
        var item = new ContentItem
        {
            Id = Guid.NewGuid(),
            ContentType = CmsContentType.Story,
            Title = "Taslak Güncel Başlık v2",
            Slug = "yayindaki-baslik",
            Status = CmsContentStatus.Published,
            CurrentRevisionNumber = 2,
            PublishedRevisionId = rev1.Id
        };

        Assert.Equal(rev1.Id, item.PublishedRevisionId);
        Assert.Equal(2, item.CurrentRevisionNumber);
        Assert.NotEqual(rev1.Title, item.Title);
    }
}
