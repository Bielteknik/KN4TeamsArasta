using System.Security.Claims;
using Arasta.Application.Search;
using Arasta.Domain.Common;
using Arasta.Domain.Search;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/account/search-history")]
[Authorize]
public sealed class AccountSearchHistoryController(ArastaDbContext dbContext) : ControllerBase
{
    private const int MaxHistoryItemsPerUser = 12;

    [HttpGet]
    public async Task<IActionResult> List(CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
        {
            return Unauthorized();
        }

        var items = await dbContext.SearchHistories.AsNoTracking()
            .Where(x => x.UserId == userId)
            .OrderByDescending(x => x.LastSearchedAtUtc)
            .Take(MaxHistoryItemsPerUser)
            .Select(x => new SearchHistoryItemDto(
                x.Id,
                x.QueryText,
                x.Scope,
                x.ResultCount,
                x.LastSearchedAtUtc))
            .ToListAsync(cancellationToken);

        return Ok(new { items });
    }

    [HttpPost]
    public async Task<IActionResult> Save(
        [FromBody] SaveSearchHistoryRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
        {
            return Unauthorized();
        }

        var raw = request.QueryText?.Trim() ?? string.Empty;
        if (raw.Length < SearchTextNormalizer.MinQueryLength || raw.Length > SearchTextNormalizer.MaxQueryLength)
        {
            return BadRequest(new
            {
                type = "https://api.arasta.org.tr/problems/validation",
                title = "Geçersiz arama geçmişi kaydı",
                status = 400,
                detail = $"Arama terimi {SearchTextNormalizer.MinQueryLength} ile {SearchTextNormalizer.MaxQueryLength} karakter arasında olmalıdır.",
                code = ApiErrorCodes.ValidationError
            });
        }

        var normalized = SearchTextNormalizer.NormalizeTurkish(raw);
        if (string.IsNullOrEmpty(normalized))
        {
            return BadRequest(new
            {
                type = "https://api.arasta.org.tr/problems/validation",
                title = "Geçersiz arama terimi",
                status = 400,
                detail = "Arama terimi geçerli karakterler içermelidir.",
                code = ApiErrorCodes.ValidationError
            });
        }

        var scope = string.IsNullOrWhiteSpace(request.Scope) ? "all" : request.Scope.Trim().ToLowerInvariant();
        if (scope.Length > 32)
        {
            scope = scope[..32];
        }

        var existing = await dbContext.SearchHistories
            .FirstOrDefaultAsync(x => x.UserId == userId && x.NormalizedQuery == normalized, cancellationToken);

        var now = DateTimeOffset.UtcNow;
        if (existing is null)
        {
            existing = new SearchHistoryRecord
            {
                UserId = userId,
                QueryText = raw,
                NormalizedQuery = normalized,
                Scope = scope,
                ResultCount = Math.Max(0, request.ResultCount),
                CreatedAtUtc = now,
                LastSearchedAtUtc = now
            };
            dbContext.SearchHistories.Add(existing);
        }
        else
        {
            existing.QueryText = raw;
            existing.Scope = scope;
            existing.ResultCount = Math.Max(0, request.ResultCount);
            existing.LastSearchedAtUtc = now;
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        // Enforce per-user cap
        var overflow = await dbContext.SearchHistories
            .Where(x => x.UserId == userId)
            .OrderByDescending(x => x.LastSearchedAtUtc)
            .Skip(MaxHistoryItemsPerUser)
            .ToListAsync(cancellationToken);

        if (overflow.Count > 0)
        {
            dbContext.SearchHistories.RemoveRange(overflow);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return Ok(new SearchHistoryItemDto(
            existing.Id,
            existing.QueryText,
            existing.Scope,
            existing.ResultCount,
            existing.LastSearchedAtUtc));
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
        {
            return Unauthorized();
        }

        var record = await dbContext.SearchHistories
            .FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId, cancellationToken);

        if (record is null)
        {
            return NotFound();
        }

        dbContext.SearchHistories.Remove(record);
        await dbContext.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpDelete]
    public async Task<IActionResult> ClearAll(CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var userId))
        {
            return Unauthorized();
        }

        var rows = await dbContext.SearchHistories
            .Where(x => x.UserId == userId)
            .ToListAsync(cancellationToken);

        if (rows.Count > 0)
        {
            dbContext.SearchHistories.RemoveRange(rows);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return NoContent();
    }

    private bool TryGetCurrentUserId(out Guid userId)
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        return Guid.TryParse(raw, out userId);
    }
}
