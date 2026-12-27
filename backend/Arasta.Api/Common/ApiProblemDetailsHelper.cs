using Arasta.Api.Middleware;
using Microsoft.AspNetCore.Mvc;

namespace Arasta.Api.Common;

public static class ApiProblemDetailsHelper
{
    public static ObjectResult Create(
        HttpContext context,
        int statusCode,
        string code,
        string title,
        string detail,
        string typeSlug = "error")
    {
        var correlationId = context.Items[CorrelationIdMiddleware.HeaderName]?.ToString();
        var payload = new
        {
            type = $"https://api.arasta.org.tr/problems/{typeSlug}",
            title,
            status = statusCode,
            detail,
            code,
            correlationId,
            timestampUtc = DateTimeOffset.UtcNow
        };

        return new ObjectResult(payload) { StatusCode = statusCode };
    }
}
