using System.Security.Claims;
using Arasta.Api.Common;
using Arasta.Api.Middleware;
using Arasta.Application.Audit;
using Arasta.Application.Catalog;
using Arasta.Domain.Audit;
using Arasta.Domain.Catalog;
using Arasta.Domain.Common;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/catalog/categories")]
public sealed class CategoriesController(
    ArastaDbContext dbContext,
    IAuditLogService auditLogService) : ControllerBase
{
    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> GetAll([FromQuery] bool includeInactive = false, CancellationToken cancellationToken = default)
    {
        var query = dbContext.Categories.AsNoTracking();
        if (!includeInactive)
        {
            query = query.Where(c => c.IsActive && !c.IsArchived);
        }

        var counts = await dbContext.Products.AsNoTracking()
            .Where(p => p.IsPublished && p.ModerationStatus == ModerationStatus.Published)
            .GroupBy(p => p.CategoryId)
            .Select(g => new { CategoryId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.CategoryId, x => x.Count, cancellationToken);

        var items = await query
            .OrderBy(c => c.DisplayOrder)
            .ThenBy(c => c.Name)
            .ToListAsync(cancellationToken);

        return Ok(items.Select(c => MapDto(c, counts.GetValueOrDefault(c.Id, 0))).ToList());
    }

    [HttpGet("tree")]
    [AllowAnonymous]
    public async Task<IActionResult> GetTree(CancellationToken cancellationToken = default)
    {
        var counts = await dbContext.Products.AsNoTracking()
            .Where(p => p.IsPublished && p.ModerationStatus == ModerationStatus.Published)
            .GroupBy(p => p.CategoryId)
            .Select(g => new { CategoryId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.CategoryId, x => x.Count, cancellationToken);

        var all = await dbContext.Categories.AsNoTracking()
            .Where(c => c.IsActive && !c.IsArchived)
            .OrderBy(c => c.DisplayOrder)
            .ThenBy(c => c.Name)
            .ToListAsync(cancellationToken);

        var lookup = all.ToLookup(c => c.ParentCategoryId);

        List<CategoryTreeNodeDto> BuildNodes(Guid? parentId) =>
            lookup[parentId]
                .Select(c => new CategoryTreeNodeDto(
                    c.Id,
                    c.ParentCategoryId,
                    c.Slug,
                    c.Name,
                    c.Subtitle,
                    c.DisplayOrder,
                    c.IsActive,
                    counts.GetValueOrDefault(c.Id, 0),
                    BuildNodes(c.Id)))
                .ToList();

        return Ok(BuildNodes(null));
    }

    [HttpGet("{slugOrId}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetBySlugOrId(string slugOrId, CancellationToken cancellationToken = default)
    {
        var isGuid = Guid.TryParse(slugOrId, out var id);
        var category = await dbContext.Categories.AsNoTracking()
            .FirstOrDefaultAsync(c => isGuid ? c.Id == id : c.Slug == slugOrId, cancellationToken);

        if (category is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Kategori bulunamadı", $"'{slugOrId}' kategorisi bulunamadı.", "not-found");
        }

        var isAdmin = string.Equals(User.FindFirstValue("user_type"), "Admin", StringComparison.OrdinalIgnoreCase);
        if (!isAdmin && (!category.IsActive || category.IsArchived))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Kategori bulunamadı", $"'{slugOrId}' kategorisi aktif değil.", "not-found");
        }

        var count = await dbContext.Products.AsNoTracking()
            .CountAsync(p => p.CategoryId == category.Id && p.IsPublished, cancellationToken);

        return Ok(MapDto(category, count));
    }

    [HttpPost]
    [Authorize(Policy = "Arasta.Permission.carsi-koleksiyonlar.create")]
    public async Task<IActionResult> Create([FromBody] CreateCategoryRequest request, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Kategori adı zorunlu", "Kategori adı boş olamaz.", "validation-error");
        }

        var slug = SlugHelper.Normalize(string.IsNullOrWhiteSpace(request.Slug) ? request.Name : request.Slug);
        if (string.IsNullOrWhiteSpace(slug))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz slug", "Geçerli bir kategori slug değeri üretilemedi.", "validation-error");
        }

        if (await dbContext.Categories.AnyAsync(c => c.Slug == slug, cancellationToken))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Slug zaten kullanımda", $"'{slug}' slug değerine sahip başka bir kategori mevcut.", "business-rule-violation");
        }

        if (request.ParentCategoryId is { } parentId &&
            !await dbContext.Categories.AnyAsync(c => c.Id == parentId, cancellationToken))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Üst kategori bulunamadı", "Belirtilen üst kategori bulunamadı.", "not-found");
        }

        var category = new Category
        {
            Id = Guid.NewGuid(),
            ParentCategoryId = request.ParentCategoryId,
            Slug = slug,
            Name = request.Name.Trim(),
            Subtitle = request.Subtitle?.Trim() ?? string.Empty,
            Description = request.Description?.Trim() ?? string.Empty,
            ImageUrl = request.ImageUrl?.Trim() ?? string.Empty,
            DisplayOrder = request.DisplayOrder,
            IsActive = request.IsActive,
            IsArchived = false,
            SeoTitle = request.SeoTitle?.Trim(),
            SeoDescription = request.SeoDescription?.Trim(),
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        dbContext.Categories.Add(category);
        await dbContext.SaveChangesAsync(cancellationToken);

        await WriteAuditAsync("create", category.Id.ToString(), null, $"{{\"slug\":\"{category.Slug}\",\"name\":\"{category.Name}\"}}", cancellationToken);

        return CreatedAtAction(nameof(GetBySlugOrId), new { slugOrId = category.Slug }, MapDto(category, 0));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = "Arasta.Permission.carsi-koleksiyonlar.edit")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateCategoryRequest request, CancellationToken cancellationToken)
    {
        var category = await dbContext.Categories.FirstOrDefaultAsync(c => c.Id == id, cancellationToken);
        if (category is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Kategori bulunamadı", "Güncellenecek kategori bulunamadı.", "not-found");
        }

        if (request.ParentCategoryId == id)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Döngüsel kategori hatası", "Bir kategori kendisinin ebeveyni olamaz.", "business-rule-violation");
        }

        if (request.ParentCategoryId is { } parentId)
        {
            if (await WouldCreateCycleAsync(id, parentId, cancellationToken))
            {
                return ApiProblemDetailsHelper.Create(
                    HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                    "Döngüsel kategori hatası", "Seçilen üst kategori döngüsel bir hiyerarşi oluşturuyor.", "business-rule-violation");
            }
        }

        var nextSlug = SlugHelper.Normalize(string.IsNullOrWhiteSpace(request.Slug) ? category.Slug : request.Slug);
        if (!string.Equals(nextSlug, category.Slug, StringComparison.Ordinal) &&
            await dbContext.Categories.AnyAsync(c => c.Slug == nextSlug && c.Id != id, cancellationToken))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Slug zaten kullanımda", $"'{nextSlug}' slug değerine sahip başka bir kategori mevcut.", "business-rule-violation");
        }

        var before = $"{{\"name\":\"{category.Name}\",\"slug\":\"{category.Slug}\",\"isActive\":{category.IsActive.ToString().ToLowerInvariant()}}}";
        category.ParentCategoryId = request.ParentCategoryId;
        category.Name = request.Name.Trim();
        category.Slug = nextSlug;
        category.Subtitle = request.Subtitle?.Trim() ?? string.Empty;
        category.Description = request.Description?.Trim() ?? string.Empty;
        category.ImageUrl = request.ImageUrl?.Trim() ?? string.Empty;
        category.DisplayOrder = request.DisplayOrder;
        category.IsActive = request.IsActive;
        category.IsArchived = request.IsArchived;
        category.SeoTitle = request.SeoTitle?.Trim();
        category.SeoDescription = request.SeoDescription?.Trim();
        category.UpdatedAtUtc = DateTimeOffset.UtcNow;

        await dbContext.SaveChangesAsync(cancellationToken);

        var after = $"{{\"name\":\"{category.Name}\",\"slug\":\"{category.Slug}\",\"isActive\":{category.IsActive.ToString().ToLowerInvariant()}}}";
        await WriteAuditAsync("edit", category.Id.ToString(), before, after, cancellationToken);

        var count = await dbContext.Products.AsNoTracking()
            .CountAsync(p => p.CategoryId == category.Id && p.IsPublished, cancellationToken);

        return Ok(MapDto(category, count));
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Policy = "Arasta.Permission.carsi-koleksiyonlar.delete")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var category = await dbContext.Categories.FirstOrDefaultAsync(c => c.Id == id, cancellationToken);
        if (category is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Kategori bulunamadı", "Silinecek kategori bulunamadı.", "not-found");
        }

        var productCount = await dbContext.Products.CountAsync(p => p.CategoryId == id, cancellationToken);
        if (productCount > 0)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Kategori silme işlemi engellendi",
                $"Silme engellendi: kategoriye bağlı {productCount} ürün bulunuyor. Bunun yerine arşivleyebilirsiniz.",
                "business-rule-violation");
        }

        var hasChildren = await dbContext.Categories.AnyAsync(c => c.ParentCategoryId == id, cancellationToken);
        if (hasChildren)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Kategori silme işlemi engellendi",
                "Alt kategorileri bulunan bir kategori silinemez.",
                "business-rule-violation");
        }

        category.IsActive = false;
        category.IsArchived = true;
        category.DeletedAtUtc = DateTimeOffset.UtcNow;
        category.UpdatedAtUtc = DateTimeOffset.UtcNow;

        await dbContext.SaveChangesAsync(cancellationToken);
        await WriteAuditAsync("delete", category.Id.ToString(), $"{{\"slug\":\"{category.Slug}\"}}", "{\"archived\":true}", cancellationToken);

        return NoContent();
    }

    private async Task<bool> WouldCreateCycleAsync(Guid categoryId, Guid candidateParentId, CancellationToken cancellationToken)
    {
        var allParents = await dbContext.Categories.AsNoTracking()
            .Select(c => new { c.Id, c.ParentCategoryId })
            .ToDictionaryAsync(c => c.Id, c => c.ParentCategoryId, cancellationToken);

        if (!allParents.ContainsKey(candidateParentId)) return true;

        Guid? current = candidateParentId;
        var visited = new HashSet<Guid>();
        while (current is { } currId)
        {
            if (currId == categoryId) return true;
            if (!visited.Add(currId)) return true;
            current = allParents.GetValueOrDefault(currId);
        }

        return false;
    }

    private Task WriteAuditAsync(string action, string entityId, string? before, string? after, CancellationToken cancellationToken)
    {
        var actorIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        _ = Guid.TryParse(actorIdStr, out var actorId);
        var actorName = User.FindFirstValue("full_name") ?? "admin";
        var roleId = User.FindFirstValue("admin_role");
        var corrId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;

        return auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, roleId, action, AdminModuleIds.CarsiKoleksiyonlar,
                "Category", entityId, null, before, after, corrId, AuditResult.Success),
            cancellationToken);
    }

    private static CategoryDto MapDto(Category c, int productCount) => new(
        c.Id, c.ParentCategoryId, c.Slug, c.Name, c.Subtitle, c.Description,
        c.ImageUrl, c.DisplayOrder, c.IsActive, c.IsArchived, productCount,
        c.CreatedAtUtc, c.UpdatedAtUtc, c.SeoTitle, c.SeoDescription);
}
