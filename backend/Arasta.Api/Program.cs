using System.Text;
using System.Text.Json;
using System.Threading.RateLimiting;
using Arasta.Api.Authorization;
using Arasta.Api.Middleware;
using Arasta.Domain.Common;
using Arasta.Infrastructure;
using Arasta.Infrastructure.Auth;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddArastaInfrastructure(builder.Configuration);

builder.Services
    .AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
        options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer();

builder.Services
    .AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
    .Configure<IOptions<JwtOptions>, IWebHostEnvironment>((options, jwtOptsAccessor, env) =>
    {
        var jwtOptions = jwtOptsAccessor.Value;
        options.RequireHttpsMetadata = !env.IsDevelopment() && !env.IsEnvironment("Testing");
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtOptions.Issuer,
            ValidateAudience = true,
            ValidAudience = jwtOptions.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(
                    string.IsNullOrWhiteSpace(jwtOptions.SigningKey)
                        ? "UNCONFIGURED_PLACEHOLDER_KEY_MUST_BE_OVERRIDDEN"
                        : jwtOptions.SigningKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.Zero
        };

        options.Events = new JwtBearerEvents
        {
            OnChallenge = async context =>
            {
                context.HandleResponse();
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                context.Response.ContentType = "application/problem+json";
                var correlationId = context.HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString();
                await context.Response.WriteAsync(JsonSerializer.Serialize(new
                {
                    type = "https://api.arasta.org.tr/problems/unauthorized",
                    title = "Kimlik doğrulama gerekli",
                    status = 401,
                    detail = "Geçerli bir erişim anahtarı (Bearer token) sağlanmadı veya süresi dolmuş.",
                    code = ApiErrorCodes.Unauthorized,
                    correlationId,
                    timestampUtc = DateTimeOffset.UtcNow
                }));
            },
            OnForbidden = async context =>
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                context.Response.ContentType = "application/problem+json";
                var correlationId = context.HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString();
                await context.Response.WriteAsync(JsonSerializer.Serialize(new
                {
                    type = "https://api.arasta.org.tr/problems/forbidden",
                    title = "Erişim reddedildi",
                    status = 403,
                    detail = "Bu işlem için gerekli rol veya modül yetkisine sahip değilsiniz.",
                    code = ApiErrorCodes.Forbidden,
                    correlationId,
                    timestampUtc = DateTimeOffset.UtcNow
                }));
            }
        };
    });

builder.Services.AddAuthorization(options => options.AddArastaRbacPolicies());
builder.Services.AddSingleton<IAuthorizationHandler, AdminRbacAuthorizationHandler>();
builder.Services.AddSingleton<IAuthorizationHandler, AdminRolePolicyAuthorizationHandler>();

var searchRateLimitPerMinute = Math.Max(1, builder.Configuration.GetValue<int?>("Search:RateLimitPerMinute") ?? 60);
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, token) =>
    {
        context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
        context.HttpContext.Response.ContentType = "application/problem+json";
        var correlationId = context.HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString();
        await context.HttpContext.Response.WriteAsync(JsonSerializer.Serialize(new
        {
            type = "https://api.arasta.org.tr/problems/rate-limited",
            title = "Çok fazla arama isteği",
            status = 429,
            detail = "Arama hız sınırına ulaştınız. Lütfen kısa bir süre sonra tekrar deneyin.",
            code = "RATE_LIMITED",
            correlationId,
            timestampUtc = DateTimeOffset.UtcNow
        }), token);
    };

    options.AddPolicy("search", httpContext =>
    {
        var key = httpContext.User.Identity?.IsAuthenticated == true
            ? $"user:{httpContext.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value}"
            : $"ip:{httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown"}";

        return RateLimitPartition.GetFixedWindowLimiter(
            key,
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = searchRateLimitPerMinute,
                Window = TimeSpan.FromMinutes(1),
                QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                QueueLimit = 0
            });
    });
});

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:3000"];

if (allowedOrigins.Any(o => o.Trim() == "*"))
{
    throw new InvalidOperationException(
        "Wildcard '*' CORS origin cannot be combined with AllowCredentials().");
}

builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendCors", policy =>
    {
        policy.WithOrigins(allowedOrigins)
              .WithMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
              .WithHeaders("Authorization", "Content-Type", "X-Correlation-Id", "X-Requested-With", "Idempotency-Key", "If-Match", "X-Cart-Guest-Token")
              .WithExposedHeaders("X-Correlation-Id")
              .AllowCredentials();
    });
});

var app = builder.Build();

if (args.Contains("--bootstrap-platform-owner", StringComparer.OrdinalIgnoreCase))
{
    var result = await PlatformOwnerBootstrapper.EnsurePlatformOwnerAsync(app.Services);
    Console.WriteLine($"PlatformOwnerBootstrap: status={result.Status}, created={result.Created}, userId={result.UserId}");
    return;
}

app.UseMiddleware<CorrelationIdMiddleware>();
app.UseCors("FrontendCors");
app.UseHttpsRedirection();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
app.MapControllers();

app.Run();

public partial class Program { }
