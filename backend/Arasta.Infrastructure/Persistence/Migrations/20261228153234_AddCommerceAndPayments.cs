using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Arasta.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCommerceAndPayments : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "commerce_carts",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CustomerUserId = table.Column<Guid>(type: "uuid", nullable: true),
                    GuestTokenHash = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: true),
                    DiscountCode = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    Currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ExpiresAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_commerce_carts", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "commerce_idempotency_records",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    IdempotencyKey = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    RequestHash = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    ResponseStatusCode = table.Column<int>(type: "integer", nullable: false),
                    ResponseBodyJson = table.Column<string>(type: "text", nullable: false),
                    MasterOrderId = table.Column<Guid>(type: "uuid", nullable: true),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_commerce_idempotency_records", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "commerce_master_orders",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    OrderNumber = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    CustomerUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    ShippingAddressJson = table.Column<string>(type: "text", nullable: false),
                    BillingAddressJson = table.Column<string>(type: "text", nullable: false),
                    DiscountCode = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    Currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    SubtotalKurus = table.Column<long>(type: "bigint", nullable: false),
                    ShippingTotalKurus = table.Column<long>(type: "bigint", nullable: false),
                    DiscountTotalKurus = table.Column<long>(type: "bigint", nullable: false),
                    GrandTotalKurus = table.Column<long>(type: "bigint", nullable: false),
                    PaymentStatus = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    PaymentProvider = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    PaidAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_commerce_master_orders", x => x.Id);
                    table.CheckConstraint("ck_master_order_grand_total_non_negative", "\"GrandTotalKurus\" >= 0");
                });

            migrationBuilder.CreateTable(
                name: "commerce_payment_webhook_events",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Provider = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    ExternalEventId = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    EventType = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    PayloadHash = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    MasterOrderId = table.Column<Guid>(type: "uuid", nullable: true),
                    ProcessedStatus = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    ReceivedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ProcessedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_commerce_payment_webhook_events", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "finance_ledger_transactions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    MasterOrderId = table.Column<Guid>(type: "uuid", nullable: false),
                    SubOrderId = table.Column<Guid>(type: "uuid", nullable: true),
                    StoreId = table.Column<Guid>(type: "uuid", nullable: true),
                    TransactionType = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Direction = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    AmountKurus = table.Column<long>(type: "bigint", nullable: false),
                    Currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    ReferenceKey = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    CorrelationId = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    Description = table.Column<string>(type: "character varying(400)", maxLength: 400, nullable: false),
                    OccurredAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_finance_ledger_transactions", x => x.Id);
                    table.CheckConstraint("ck_finance_ledger_amount_non_negative", "\"AmountKurus\" >= 0");
                });

            migrationBuilder.CreateTable(
                name: "commerce_cart_items",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CartId = table.Column<Guid>(type: "uuid", nullable: false),
                    ProductId = table.Column<Guid>(type: "uuid", nullable: false),
                    VariantId = table.Column<Guid>(type: "uuid", nullable: true),
                    StoreId = table.Column<Guid>(type: "uuid", nullable: false),
                    Quantity = table.Column<int>(type: "integer", nullable: false),
                    CustomNote = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    CustomOrderDetailsJson = table.Column<string>(type: "text", nullable: true),
                    AddedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_commerce_cart_items", x => x.Id);
                    table.CheckConstraint("ck_cart_item_qty_positive", "\"Quantity\" > 0");
                    table.ForeignKey(
                        name: "FK_commerce_cart_items_commerce_carts_CartId",
                        column: x => x.CartId,
                        principalTable: "commerce_carts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "commerce_payment_transactions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    MasterOrderId = table.Column<Guid>(type: "uuid", nullable: false),
                    Provider = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    ProviderPaymentId = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    AmountKurus = table.Column<long>(type: "bigint", nullable: false),
                    Currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    Status = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    ThreeDsRedirectUrl = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    FailureReason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    RawProviderReference = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    CompletedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_commerce_payment_transactions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_commerce_payment_transactions_commerce_master_orders_Master~",
                        column: x => x.MasterOrderId,
                        principalTable: "commerce_master_orders",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "commerce_sub_orders",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    MasterOrderId = table.Column<Guid>(type: "uuid", nullable: false),
                    SubOrderNumber = table.Column<string>(type: "character varying(48)", maxLength: 48, nullable: false),
                    StoreId = table.Column<Guid>(type: "uuid", nullable: false),
                    VendorId = table.Column<Guid>(type: "uuid", nullable: false),
                    Status = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    SubtotalKurus = table.Column<long>(type: "bigint", nullable: false),
                    ShippingKurus = table.Column<long>(type: "bigint", nullable: false),
                    DiscountKurus = table.Column<long>(type: "bigint", nullable: false),
                    CommissionRateBps = table.Column<int>(type: "integer", nullable: false),
                    CommissionKurus = table.Column<long>(type: "bigint", nullable: false),
                    VendorNetKurus = table.Column<long>(type: "bigint", nullable: false),
                    RefundedKurus = table.Column<long>(type: "bigint", nullable: false),
                    TrackingCode = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    CarrierName = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ShippedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    DeliveredAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_commerce_sub_orders", x => x.Id);
                    table.CheckConstraint("ck_sub_order_commission_bps", "\"CommissionRateBps\" >= 0 AND \"CommissionRateBps\" <= 10000");
                    table.CheckConstraint("ck_sub_order_refunded_non_negative", "\"RefundedKurus\" >= 0");
                    table.ForeignKey(
                        name: "FK_commerce_sub_orders_commerce_master_orders_MasterOrderId",
                        column: x => x.MasterOrderId,
                        principalTable: "commerce_master_orders",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "commerce_after_sales_requests",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    MasterOrderId = table.Column<Guid>(type: "uuid", nullable: false),
                    SubOrderId = table.Column<Guid>(type: "uuid", nullable: false),
                    OrderItemId = table.Column<Guid>(type: "uuid", nullable: true),
                    CustomerUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Type = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    Status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    Reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    RequestedQuantity = table.Column<int>(type: "integer", nullable: false),
                    RequestedRefundKurus = table.Column<long>(type: "bigint", nullable: false),
                    ApprovedRefundKurus = table.Column<long>(type: "bigint", nullable: false),
                    ResolutionNote = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    ReviewedByUserId = table.Column<Guid>(type: "uuid", nullable: true),
                    ReviewedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    RefundedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_commerce_after_sales_requests", x => x.Id);
                    table.CheckConstraint("ck_after_sales_qty_positive", "\"RequestedQuantity\" > 0");
                    table.CheckConstraint("ck_after_sales_refund_non_negative", "\"RequestedRefundKurus\" >= 0 AND \"ApprovedRefundKurus\" >= 0");
                    table.ForeignKey(
                        name: "FK_commerce_after_sales_requests_commerce_sub_orders_SubOrderId",
                        column: x => x.SubOrderId,
                        principalTable: "commerce_sub_orders",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "commerce_order_items",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    SubOrderId = table.Column<Guid>(type: "uuid", nullable: false),
                    ProductId = table.Column<Guid>(type: "uuid", nullable: false),
                    VariantId = table.Column<Guid>(type: "uuid", nullable: true),
                    ProductTitle = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    VariantName = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    Sku = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    UnitPriceKurus = table.Column<long>(type: "bigint", nullable: false),
                    Quantity = table.Column<int>(type: "integer", nullable: false),
                    LineTotalKurus = table.Column<long>(type: "bigint", nullable: false),
                    DiscountShareKurus = table.Column<long>(type: "bigint", nullable: false),
                    RefundedQuantity = table.Column<int>(type: "integer", nullable: false),
                    CustomNote = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_commerce_order_items", x => x.Id);
                    table.CheckConstraint("ck_order_item_qty_positive", "\"Quantity\" > 0");
                    table.CheckConstraint("ck_order_item_refunded_qty_valid", "\"RefundedQuantity\" >= 0 AND \"RefundedQuantity\" <= \"Quantity\"");
                    table.ForeignKey(
                        name: "FK_commerce_order_items_commerce_sub_orders_SubOrderId",
                        column: x => x.SubOrderId,
                        principalTable: "commerce_sub_orders",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_commerce_after_sales_requests_CustomerUserId",
                table: "commerce_after_sales_requests",
                column: "CustomerUserId");

            migrationBuilder.CreateIndex(
                name: "IX_commerce_after_sales_requests_SubOrderId_Status",
                table: "commerce_after_sales_requests",
                columns: new[] { "SubOrderId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_commerce_cart_items_CartId_ProductId_VariantId",
                table: "commerce_cart_items",
                columns: new[] { "CartId", "ProductId", "VariantId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_commerce_carts_CustomerUserId",
                table: "commerce_carts",
                column: "CustomerUserId",
                unique: true,
                filter: "\"CustomerUserId\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_commerce_carts_GuestTokenHash",
                table: "commerce_carts",
                column: "GuestTokenHash",
                unique: true,
                filter: "\"GuestTokenHash\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_commerce_idempotency_records_UserId_IdempotencyKey",
                table: "commerce_idempotency_records",
                columns: new[] { "UserId", "IdempotencyKey" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_commerce_master_orders_CustomerUserId_CreatedAtUtc",
                table: "commerce_master_orders",
                columns: new[] { "CustomerUserId", "CreatedAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_commerce_master_orders_OrderNumber",
                table: "commerce_master_orders",
                column: "OrderNumber",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_commerce_order_items_SubOrderId",
                table: "commerce_order_items",
                column: "SubOrderId");

            migrationBuilder.CreateIndex(
                name: "IX_commerce_payment_transactions_MasterOrderId",
                table: "commerce_payment_transactions",
                column: "MasterOrderId");

            migrationBuilder.CreateIndex(
                name: "IX_commerce_payment_transactions_Provider_ProviderPaymentId",
                table: "commerce_payment_transactions",
                columns: new[] { "Provider", "ProviderPaymentId" });

            migrationBuilder.CreateIndex(
                name: "IX_commerce_payment_webhook_events_Provider_ExternalEventId",
                table: "commerce_payment_webhook_events",
                columns: new[] { "Provider", "ExternalEventId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_commerce_sub_orders_MasterOrderId",
                table: "commerce_sub_orders",
                column: "MasterOrderId");

            migrationBuilder.CreateIndex(
                name: "IX_commerce_sub_orders_StoreId_Status_CreatedAtUtc",
                table: "commerce_sub_orders",
                columns: new[] { "StoreId", "Status", "CreatedAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_commerce_sub_orders_SubOrderNumber",
                table: "commerce_sub_orders",
                column: "SubOrderNumber",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_finance_ledger_transactions_MasterOrderId_OccurredAtUtc",
                table: "finance_ledger_transactions",
                columns: new[] { "MasterOrderId", "OccurredAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_finance_ledger_transactions_ReferenceKey",
                table: "finance_ledger_transactions",
                column: "ReferenceKey",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_finance_ledger_transactions_StoreId_OccurredAtUtc",
                table: "finance_ledger_transactions",
                columns: new[] { "StoreId", "OccurredAtUtc" });

            if (ActiveProvider == "Npgsql.EntityFrameworkCore.PostgreSQL")
            {
                migrationBuilder.Sql("""
                    CREATE OR REPLACE FUNCTION prevent_finance_ledger_mutation()
                    RETURNS trigger AS $$
                    BEGIN
                        RAISE EXCEPTION 'finance_ledger_transactions is append-only: UPDATE and DELETE operations are forbidden';
                    END;
                    $$ LANGUAGE plpgsql;

                    DROP TRIGGER IF EXISTS trg_finance_ledger_append_only ON finance_ledger_transactions;

                    CREATE TRIGGER trg_finance_ledger_append_only
                    BEFORE UPDATE OR DELETE ON finance_ledger_transactions
                    FOR EACH ROW
                    EXECUTE FUNCTION prevent_finance_ledger_mutation();

                    REVOKE UPDATE, DELETE ON TABLE finance_ledger_transactions FROM PUBLIC;
                    """);
            }
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            if (ActiveProvider == "Npgsql.EntityFrameworkCore.PostgreSQL")
            {
                migrationBuilder.Sql("""
                    DROP TRIGGER IF EXISTS trg_finance_ledger_append_only ON finance_ledger_transactions;
                    DROP FUNCTION IF EXISTS prevent_finance_ledger_mutation();
                    """);
            }

            migrationBuilder.DropTable(
                name: "commerce_after_sales_requests");

            migrationBuilder.DropTable(
                name: "commerce_cart_items");

            migrationBuilder.DropTable(
                name: "commerce_idempotency_records");

            migrationBuilder.DropTable(
                name: "commerce_order_items");

            migrationBuilder.DropTable(
                name: "commerce_payment_transactions");

            migrationBuilder.DropTable(
                name: "commerce_payment_webhook_events");

            migrationBuilder.DropTable(
                name: "finance_ledger_transactions");

            migrationBuilder.DropTable(
                name: "commerce_carts");

            migrationBuilder.DropTable(
                name: "commerce_sub_orders");

            migrationBuilder.DropTable(
                name: "commerce_master_orders");
        }
    }
}
