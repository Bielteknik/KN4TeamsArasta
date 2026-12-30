using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Arasta.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCustomerAccountModules : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "account_customer_addresses",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Title = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    RecipientName = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    Phone = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    City = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    District = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    Neighborhood = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    AddressLine = table.Column<string>(type: "character varying(400)", maxLength: 400, nullable: false),
                    PostalCode = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    IsDefaultShipping = table.Column<bool>(type: "boolean", nullable: false),
                    IsDefaultBilling = table.Column<bool>(type: "boolean", nullable: false),
                    AddressType = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    CompanyName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    TaxOrIdNumber = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    TaxOffice = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_account_customer_addresses", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "account_customer_favorites",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    ProductId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_account_customer_favorites", x => x.Id);
                    table.ForeignKey(
                        name: "FK_account_customer_favorites_catalog_products_ProductId",
                        column: x => x.ProductId,
                        principalTable: "catalog_products",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "account_customer_profiles",
                columns: table => new
                {
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    City = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    BirthDate = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    AvatarUrl = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    BioNote = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    CraftInterestsJson = table.Column<string>(type: "text", nullable: false),
                    OrderUpdates = table.Column<bool>(type: "boolean", nullable: false),
                    EditorialNewsletter = table.Column<bool>(type: "boolean", nullable: false),
                    WorkshopInvites = table.Column<bool>(type: "boolean", nullable: false),
                    MessageAlerts = table.Column<bool>(type: "boolean", nullable: false),
                    CampaignEmails = table.Column<bool>(type: "boolean", nullable: false),
                    FollowedStoreAnnouncements = table.Column<bool>(type: "boolean", nullable: false),
                    AllowArtisanDirectContact = table.Column<bool>(type: "boolean", nullable: false),
                    UpdatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_account_customer_profiles", x => x.UserId);
                });

            migrationBuilder.CreateTable(
                name: "account_message_threads",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CustomerUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    VendorUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    StoreId = table.Column<Guid>(type: "uuid", nullable: false),
                    OrderNumber = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    SubOrderNumber = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    ProductTitle = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    CustomerUnreadCount = table.Column<int>(type: "integer", nullable: false),
                    VendorUnreadCount = table.Column<int>(type: "integer", nullable: false),
                    LastMessageAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_account_message_threads", x => x.Id);
                    table.ForeignKey(
                        name: "FK_account_message_threads_catalog_stores_StoreId",
                        column: x => x.StoreId,
                        principalTable: "catalog_stores",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "account_user_notifications",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Category = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    CategoryLabel = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Message = table.Column<string>(type: "character varying(600)", maxLength: 600, nullable: false),
                    TargetKind = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    TargetValue = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    Priority = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    IsRead = table.Column<bool>(type: "boolean", nullable: false),
                    ReadAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    EmailDispatchStatus = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_account_user_notifications", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "account_message_entries",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ThreadId = table.Column<Guid>(type: "uuid", nullable: false),
                    SenderUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    SenderRole = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    SenderName = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    Body = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    IsRead = table.Column<bool>(type: "boolean", nullable: false),
                    ReadAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_account_message_entries", x => x.Id);
                    table.ForeignKey(
                        name: "FK_account_message_entries_account_message_threads_ThreadId",
                        column: x => x.ThreadId,
                        principalTable: "account_message_threads",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_account_customer_addresses_UserId_UpdatedAtUtc",
                table: "account_customer_addresses",
                columns: new[] { "UserId", "UpdatedAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_account_customer_favorites_ProductId",
                table: "account_customer_favorites",
                column: "ProductId");

            migrationBuilder.CreateIndex(
                name: "IX_account_customer_favorites_UserId_ProductId",
                table: "account_customer_favorites",
                columns: new[] { "UserId", "ProductId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_account_message_entries_ThreadId_CreatedAtUtc",
                table: "account_message_entries",
                columns: new[] { "ThreadId", "CreatedAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_account_message_threads_CustomerUserId_LastMessageAtUtc",
                table: "account_message_threads",
                columns: new[] { "CustomerUserId", "LastMessageAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_account_message_threads_CustomerUserId_StoreId_OrderNumber",
                table: "account_message_threads",
                columns: new[] { "CustomerUserId", "StoreId", "OrderNumber" });

            migrationBuilder.CreateIndex(
                name: "IX_account_message_threads_StoreId",
                table: "account_message_threads",
                column: "StoreId");

            migrationBuilder.CreateIndex(
                name: "IX_account_message_threads_VendorUserId_LastMessageAtUtc",
                table: "account_message_threads",
                columns: new[] { "VendorUserId", "LastMessageAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_account_user_notifications_UserId_IsRead_CreatedAtUtc",
                table: "account_user_notifications",
                columns: new[] { "UserId", "IsRead", "CreatedAtUtc" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "account_customer_addresses");

            migrationBuilder.DropTable(
                name: "account_customer_favorites");

            migrationBuilder.DropTable(
                name: "account_customer_profiles");

            migrationBuilder.DropTable(
                name: "account_message_entries");

            migrationBuilder.DropTable(
                name: "account_user_notifications");

            migrationBuilder.DropTable(
                name: "account_message_threads");
        }
    }
}
