using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Arasta.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddFinancePayoutsAndReconciliation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "finance_payout_periods",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    PeriodCode = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    StartDateUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    EndDateUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    Status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ClosedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    CreatedBy = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_finance_payout_periods", x => x.Id);
                    table.CheckConstraint("ck_finance_payout_period_dates", "\"EndDateUtc\" >= \"StartDateUtc\"");
                });

            migrationBuilder.CreateTable(
                name: "finance_reconciliations",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ReconciliationCode = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    PeriodId = table.Column<Guid>(type: "uuid", nullable: true),
                    Status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    ExpectedAmountKurus = table.Column<long>(type: "bigint", nullable: false),
                    ActualAmountKurus = table.Column<long>(type: "bigint", nullable: false),
                    DifferenceAmountKurus = table.Column<long>(type: "bigint", nullable: false),
                    FindingsJson = table.Column<string>(type: "text", nullable: false),
                    Notes = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    CreatedBy = table.Column<Guid>(type: "uuid", nullable: false),
                    CompletedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_finance_reconciliations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_finance_reconciliations_finance_payout_periods_PeriodId",
                        column: x => x.PeriodId,
                        principalTable: "finance_payout_periods",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "finance_vendor_payouts",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    VendorId = table.Column<Guid>(type: "uuid", nullable: false),
                    PayoutPeriodId = table.Column<Guid>(type: "uuid", nullable: false),
                    GrossSalesKurus = table.Column<long>(type: "bigint", nullable: false),
                    CommissionKurus = table.Column<long>(type: "bigint", nullable: false),
                    RefundAmountKurus = table.Column<long>(type: "bigint", nullable: false),
                    AdjustmentAmountKurus = table.Column<long>(type: "bigint", nullable: false),
                    NetPayableKurus = table.Column<long>(type: "bigint", nullable: false),
                    Currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    Status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    PaymentReference = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    OperatorNote = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    FailureReason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    CalculatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    ApprovedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    ApprovedBy = table.Column<Guid>(type: "uuid", nullable: true),
                    PaidAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    PaidBy = table.Column<Guid>(type: "uuid", nullable: true),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_finance_vendor_payouts", x => x.Id);
                    table.CheckConstraint("ck_finance_vendor_payout_amounts_non_negative", "\"GrossSalesKurus\" >= 0 AND \"CommissionKurus\" >= 0 AND \"RefundAmountKurus\" >= 0");
                    table.ForeignKey(
                        name: "FK_finance_vendor_payouts_catalog_vendors_VendorId",
                        column: x => x.VendorId,
                        principalTable: "catalog_vendors",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_finance_vendor_payouts_finance_payout_periods_PayoutPeriodId",
                        column: x => x.PayoutPeriodId,
                        principalTable: "finance_payout_periods",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "finance_vendor_payout_items",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    VendorPayoutId = table.Column<Guid>(type: "uuid", nullable: false),
                    SubOrderId = table.Column<Guid>(type: "uuid", nullable: false),
                    FinanceLedgerEntryId = table.Column<Guid>(type: "uuid", nullable: false),
                    AmountKurus = table.Column<long>(type: "bigint", nullable: false),
                    EntryType = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_finance_vendor_payout_items", x => x.Id);
                    table.ForeignKey(
                        name: "FK_finance_vendor_payout_items_commerce_sub_orders_SubOrderId",
                        column: x => x.SubOrderId,
                        principalTable: "commerce_sub_orders",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_finance_vendor_payout_items_finance_ledger_transactions_Fin~",
                        column: x => x.FinanceLedgerEntryId,
                        principalTable: "finance_ledger_transactions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_finance_vendor_payout_items_finance_vendor_payouts_VendorPa~",
                        column: x => x.VendorPayoutId,
                        principalTable: "finance_vendor_payouts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_finance_payout_periods_PeriodCode",
                table: "finance_payout_periods",
                column: "PeriodCode",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_finance_payout_periods_Status_StartDateUtc",
                table: "finance_payout_periods",
                columns: new[] { "Status", "StartDateUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_finance_reconciliations_PeriodId",
                table: "finance_reconciliations",
                column: "PeriodId");

            migrationBuilder.CreateIndex(
                name: "IX_finance_reconciliations_ReconciliationCode",
                table: "finance_reconciliations",
                column: "ReconciliationCode",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_finance_reconciliations_Status_CreatedAtUtc",
                table: "finance_reconciliations",
                columns: new[] { "Status", "CreatedAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_finance_vendor_payout_items_FinanceLedgerEntryId",
                table: "finance_vendor_payout_items",
                column: "FinanceLedgerEntryId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_finance_vendor_payout_items_SubOrderId",
                table: "finance_vendor_payout_items",
                column: "SubOrderId");

            migrationBuilder.CreateIndex(
                name: "IX_finance_vendor_payout_items_VendorPayoutId_SubOrderId",
                table: "finance_vendor_payout_items",
                columns: new[] { "VendorPayoutId", "SubOrderId" });

            migrationBuilder.CreateIndex(
                name: "IX_finance_vendor_payouts_PayoutPeriodId",
                table: "finance_vendor_payouts",
                column: "PayoutPeriodId");

            migrationBuilder.CreateIndex(
                name: "IX_finance_vendor_payouts_Status_CreatedAtUtc",
                table: "finance_vendor_payouts",
                columns: new[] { "Status", "CreatedAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_finance_vendor_payouts_VendorId_PayoutPeriodId",
                table: "finance_vendor_payouts",
                columns: new[] { "VendorId", "PayoutPeriodId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "finance_reconciliations");

            migrationBuilder.DropTable(
                name: "finance_vendor_payout_items");

            migrationBuilder.DropTable(
                name: "finance_vendor_payouts");

            migrationBuilder.DropTable(
                name: "finance_payout_periods");
        }
    }
}
