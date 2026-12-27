using Arasta.Api.Middleware;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/[controller]")]
public sealed class HealthController(ArastaDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken cancellationToken)
    {
        var correlationId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString();
        bool databaseConnected;
        string databaseStatus;

        try
        {
            databaseConnected = await dbContext.Database.CanConnectAsync(cancellationToken);
            databaseStatus = databaseConnected ? "connected" : "unreachable";
        }
        catch (Exception)
        {
            databaseConnected = false;
            databaseStatus = "error";
        }

        return Ok(new
        {
            status = databaseConnected ? "healthy" : "degraded",
            service = "Arasta.Api",
            framework = ".NET 10",
            database = new
            {
                provider = dbContext.Database.ProviderName,
                status = databaseStatus,
                connected = databaseConnected
            },
            timestampUtc = DateTimeOffset.UtcNow,
            correlationId
        });
    }
}
