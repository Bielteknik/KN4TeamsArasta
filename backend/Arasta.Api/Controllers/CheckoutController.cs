using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Arasta.Api.Common;
using Arasta.Api.Middleware;
using Arasta.Application.Audit;
using Arasta.Application.Commerce;
using Arasta.Application.Payments;
using Arasta.Domain.Audit;
using Arasta.Domain.Catalog;
using Arasta.Domain.Commerce;
using Arasta.Domain.Common;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Commerce;
using Arasta.Infrastructure.Identity;
using Arasta.Infrastructure.Payments;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/checkout")]
[Authorize]
public sealed class CheckoutController(
    ArastaDbContext dbContext,
    UserManager<ApplicationUser> userManager,
    CartPricingLoader pricingLoader,
    IEnumerable<IPaymentProviderAdapter> paymentAdapters,
    IOptions<PaymentsOptions> paymentOptions,
    IAuditLogService auditLogService) : ControllerBase
{
    public const string IdempotencyKeyHeader = "Idempotency-Key";

    [HttpPost]
    public async Task<IActionResult> Checkout(
        [FromBody] CheckoutRequest request,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Yetkisiz", "Kullanıcı kimliği doğrulanamadı.", "unauthorized");
        }

        var idempotencyKey = Request.Headers[IdempotencyKeyHeader].FirstOrDefault()?.Trim();
        if (string.IsNullOrWhiteSpace(idempotencyKey))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Idempotency-Key zorunlu", "Checkout isteği için 'Idempotency-Key' başlığı zorunludur.", "validation-error");
        }

        if (request.ShippingAddress is null ||
            string.IsNullOrWhiteSpace(request.ShippingAddress.FullName) ||
            string.IsNullOrWhiteSpace(request.ShippingAddress.Phone) ||
            string.IsNullOrWhiteSpace(request.ShippingAddress.City) ||
            string.IsNullOrWhiteSpace(request.ShippingAddress.AddressLine))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Teslimat adresi eksik", "Ad soyad, telefon, şehir ve açık adres alanları zorunludur.", "validation-error");
        }

        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null || !user.IsActive || user.AccountStatus != AccountStatus.Active)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Hesap aktif değil", "Askıya alınmış veya pasif hesaplarla sipariş oluşturulamaz.", "forbidden");
        }

        var requestHash = ComputeRequestHash(request);
        var existingRecord = await dbContext.CheckoutIdempotencyRecords
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.UserId == userId && r.IdempotencyKey == idempotencyKey, cancellationToken);

        if (existingRecord is not null)
        {
            if (!string.Equals(existingRecord.RequestHash, requestHash, StringComparison.Ordinal))
            {
                return ApiProblemDetailsHelper.Create(
                    HttpContext, 409, ApiErrorCodes.DuplicateIdempotencyKey,
                    "Idempotency-Key çakışması",
                    "Aynı Idempotency-Key farklı bir checkout isteği ile yeniden kullanılamaz.",
                    "duplicate-idempotency-key");
            }

            return new ContentResult
            {
                StatusCode = existingRecord.ResponseStatusCode,
                Content = existingRecord.ResponseBodyJson,
                ContentType = "application/json"
            };
        }

        var providerName = string.IsNullOrWhiteSpace(request.PaymentProvider)
            ? paymentOptions.Value.DefaultProvider
            : request.PaymentProvider.Trim().ToLowerInvariant();

        var adapter = paymentAdapters.FirstOrDefault(a =>
            string.Equals(a.ProviderName, providerName, StringComparison.OrdinalIgnoreCase));

        if (adapter is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz ödeme sağlayıcı", $"'{providerName}' ödeme sağlayıcısı desteklenmiyor.", "validation-error");
        }

        var cart = await dbContext.Carts
            .Include(c => c.Items)
            .FirstOrDefaultAsync(c => c.CustomerUserId == userId, cancellationToken);

        if (cart is null || cart.Items.Count == 0)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Sepet boş", "Sipariş oluşturmak için sepetinizde ürün bulunmalıdır.", "business-rule-violation");
        }

        var (pricing, stockByCartItemId) = await pricingLoader.BuildPricingAsync(cart, request.DiscountCode, cancellationToken);
        if (pricing.HasIneligibleItems)
        {
            var allWarnings = pricing.VendorGroups.SelectMany(g => g.Warnings).ToList();
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Sepette satışa uygun olmayan ürün var",
                allWarnings.FirstOrDefault() ?? "Sepetinizdeki bazı ürünler şu anda satın alınamıyor.",
                "business-rule-violation");
        }

        if (request.ExpectedGrandTotalKurus is { } expectedTotal &&
            expectedTotal != pricing.GrandTotalKurus &&
            !request.AcceptPriceChange)
        {
            return Conflict(new CheckoutResponse(
                Guid.Empty,
                string.Empty,
                "PriceChanged",
                providerName,
                pricing.GrandTotalKurus,
                pricing.Currency,
                null,
                null,
                null,
                true,
                expectedTotal));
        }

        var corrId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        var orderId = Guid.NewGuid();
        var orderNumber = $"ARS-{DateTimeOffset.UtcNow:yyyyMMdd}-{orderId.ToString("N")[..6].ToUpperInvariant()}";

        var masterOrder = new MasterOrder
        {
            Id = orderId,
            OrderNumber = orderNumber,
            CustomerUserId = userId,
            ShippingAddressJson = JsonSerializer.Serialize(request.ShippingAddress),
            BillingAddressJson = JsonSerializer.Serialize(request.BillingAddress ?? request.ShippingAddress),
            DiscountCode = pricing.AppliedDiscountCode,
            Currency = pricing.Currency,
            SubtotalKurus = pricing.SubtotalKurus,
            ShippingTotalKurus = pricing.ShippingTotalKurus,
            DiscountTotalKurus = pricing.DiscountTotalKurus,
            GrandTotalKurus = pricing.GrandTotalKurus,
            PaymentStatus = MasterPaymentStatus.PendingPayment,
            PaymentProvider = providerName,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        var reservedStocks = new List<(ProductStock Stock, int Quantity)>();

        await using var tx = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var groupIndex = 1;
            foreach (var grp in pricing.VendorGroups)
            {
                var subOrder = new SubOrder
                {
                    Id = Guid.NewGuid(),
                    MasterOrderId = masterOrder.Id,
                    SubOrderNumber = $"{orderNumber}-S{groupIndex++}",
                    StoreId = grp.StoreId,
                    VendorId = grp.VendorId,
                    Status = SubOrderStatus.PendingPayment,
                    SubtotalKurus = grp.SubtotalKurus,
                    ShippingKurus = grp.ShippingKurus,
                    DiscountKurus = grp.DiscountKurus,
                    CommissionRateBps = grp.CommissionRateBps,
                    CommissionKurus = grp.CommissionKurus,
                    VendorNetKurus = grp.VendorNetKurus,
                    CreatedAtUtc = DateTimeOffset.UtcNow,
                    UpdatedAtUtc = DateTimeOffset.UtcNow
                };

                foreach (var line in grp.Lines)
                {
                    if (stockByCartItemId.TryGetValue(line.CartItemId, out var stock) && stock is not null)
                    {
                        var movement = stock.Adjust(-line.Quantity, $"checkout_reserve:{orderNumber}", userId, corrId);
                        dbContext.StockMovements.Add(movement);
                        reservedStocks.Add((stock, line.Quantity));
                    }

                    subOrder.Items.Add(new OrderItem
                    {
                        Id = Guid.NewGuid(),
                        SubOrderId = subOrder.Id,
                        ProductId = line.ProductId,
                        VariantId = line.VariantId,
                        ProductTitle = line.ProductTitle,
                        VariantName = line.VariantName,
                        Sku = line.Sku,
                        UnitPriceKurus = line.UnitPriceKurus,
                        Quantity = line.Quantity,
                        LineTotalKurus = line.LineTotalKurus,
                        DiscountShareKurus = line.DiscountShareKurus,
                        RefundedQuantity = 0,
                        CustomNote = cart.Items.FirstOrDefault(ci => ci.Id == line.CartItemId)?.CustomNote
                    });
                }

                masterOrder.SubOrders.Add(subOrder);
            }

            dbContext.MasterOrders.Add(masterOrder);
            dbContext.CartItems.RemoveRange(cart.Items);
            cart.DiscountCode = null;
            cart.UpdatedAtUtc = DateTimeOffset.UtcNow;

            await dbContext.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            await tx.RollbackAsync(cancellationToken);
            return ApiProblemDetailsHelper.Create(
                HttpContext, 409, ApiErrorCodes.ConcurrencyConflict,
                "Eşzamanlı stok çakışması",
                "Sepetinizdeki bir ürünün stoğu eşzamanlı olarak güncellendi. Lütfen sepeti yenileyip tekrar deneyin.",
                "concurrency-conflict");
        }
        catch (InvalidOperationException ex)
        {
            await tx.RollbackAsync(cancellationToken);
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Stok yetersiz", ex.Message, "business-rule-violation");
        }
        catch (DbUpdateException)
        {
            await tx.RollbackAsync(cancellationToken);
            // Concurrent duplicate Idempotency-Key check
            var concurrentExisting = await dbContext.CheckoutIdempotencyRecords
                .AsNoTracking()
                .FirstOrDefaultAsync(r => r.UserId == userId && r.IdempotencyKey == idempotencyKey, cancellationToken);
            if (concurrentExisting is not null && concurrentExisting.RequestHash == requestHash)
            {
                return new ContentResult
                {
                    StatusCode = concurrentExisting.ResponseStatusCode,
                    Content = concurrentExisting.ResponseBodyJson,
                    ContentType = "application/json"
                };
            }
            throw;
        }

        // External payment provider call MUST run outside DB transaction locks
        var callbackUrl = $"{Request.Scheme}://{Request.Host}/api/v1/payments/callback/{providerName}";
        PaymentInitiationResult initResult;
        try
        {
            initResult = await adapter.Initiate3dsPaymentAsync(new PaymentInitiationRequest(
                masterOrder.Id,
                masterOrder.OrderNumber,
                masterOrder.GrandTotalKurus,
                masterOrder.Currency,
                userId,
                user.Email ?? string.Empty,
                callbackUrl,
                corrId), cancellationToken);
        }
        catch (Exception ex)
        {
            initResult = new PaymentInitiationResult(false, providerName, string.Empty, null, null, ex.Message);
        }

        if (!initResult.Succeeded)
        {
            await CompensateFailedPaymentInitiationAsync(masterOrder.Id, reservedStocks, userId, corrId, initResult.FailureReason, cancellationToken);
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Ödeme başlatılamadı",
                initResult.FailureReason ?? "Ödeme sağlayıcısı 3DS oturumunu başlatamadı.",
                "payment-initiation-failed");
        }

        dbContext.PaymentTransactions.Add(new PaymentTransaction
        {
            Id = Guid.NewGuid(),
            MasterOrderId = masterOrder.Id,
            Provider = providerName,
            ProviderPaymentId = initResult.ProviderPaymentId,
            AmountKurus = masterOrder.GrandTotalKurus,
            Currency = masterOrder.Currency,
            Status = "Initiated",
            ThreeDsRedirectUrl = initResult.RedirectUrl,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        });

        var responsePayload = new CheckoutResponse(
            masterOrder.Id,
            masterOrder.OrderNumber,
            masterOrder.PaymentStatus.ToString(),
            providerName,
            masterOrder.GrandTotalKurus,
            masterOrder.Currency,
            initResult.RedirectUrl,
            initResult.ThreeDsHtmlContent,
            initResult.ProviderPaymentId,
            request.ExpectedGrandTotalKurus is { } exp && exp != masterOrder.GrandTotalKurus,
            request.ExpectedGrandTotalKurus);

        var responseJson = JsonSerializer.Serialize(responsePayload);

        dbContext.CheckoutIdempotencyRecords.Add(new CheckoutIdempotencyRecord
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            IdempotencyKey = idempotencyKey,
            RequestHash = requestHash,
            ResponseStatusCode = StatusCodes.Status201Created,
            ResponseBodyJson = responseJson,
            MasterOrderId = masterOrder.Id,
            CreatedAtUtc = DateTimeOffset.UtcNow
        });

        await dbContext.SaveChangesAsync(cancellationToken);

        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                userId, user.FullName, null, "create", AdminModuleIds.Siparisler,
                "MasterOrder", masterOrder.Id.ToString(), "Checkout initiated",
                null, $"{{\"orderNumber\":\"{masterOrder.OrderNumber}\",\"grandTotalKurus\":{masterOrder.GrandTotalKurus}}}",
                corrId, AuditResult.Success),
            cancellationToken);

        return StatusCode(StatusCodes.Status201Created, responsePayload);
    }

    private async Task CompensateFailedPaymentInitiationAsync(
        Guid masterOrderId,
        List<(ProductStock Stock, int Quantity)> reservedStocks,
        Guid actorUserId,
        string corrId,
        string? reason,
        CancellationToken cancellationToken)
    {
        var order = await dbContext.MasterOrders
            .Include(o => o.SubOrders)
            .FirstOrDefaultAsync(o => o.Id == masterOrderId, cancellationToken);

        if (order is not null && order.PaymentStatus == MasterPaymentStatus.PendingPayment)
        {
            order.PaymentStatus = MasterPaymentStatus.Failed;
            order.UpdatedAtUtc = DateTimeOffset.UtcNow;
            foreach (var sub in order.SubOrders)
            {
                sub.Status = SubOrderStatus.Cancelled;
                sub.UpdatedAtUtc = DateTimeOffset.UtcNow;
            }
        }

        foreach (var (stock, qty) in reservedStocks)
        {
            var movement = stock.Adjust(qty, "payment_initiation_failed_release", actorUserId, corrId);
            dbContext.StockMovements.Add(movement);
        }

        dbContext.PaymentTransactions.Add(new PaymentTransaction
        {
            Id = Guid.NewGuid(),
            MasterOrderId = masterOrderId,
            Provider = order?.PaymentProvider ?? "unknown",
            ProviderPaymentId = string.Empty,
            AmountKurus = order?.GrandTotalKurus ?? 0,
            Currency = "TRY",
            Status = "InitiationFailed",
            FailureReason = reason,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        });

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private static string ComputeRequestHash(CheckoutRequest request)
    {
        var canonical = JsonSerializer.Serialize(new
        {
            request.ShippingAddress.FullName,
            request.ShippingAddress.Phone,
            request.ShippingAddress.City,
            request.ShippingAddress.District,
            request.ShippingAddress.AddressLine,
            DiscountCode = request.DiscountCode?.Trim().ToUpperInvariant() ?? string.Empty,
            Provider = request.PaymentProvider?.Trim().ToLowerInvariant() ?? string.Empty
        });
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(canonical));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }
}
