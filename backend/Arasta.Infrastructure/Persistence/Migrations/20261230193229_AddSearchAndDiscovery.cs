using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Arasta.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSearchAndDiscovery : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "search_history",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    QueryText = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    NormalizedQuery = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    Scope = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    ResultCount = table.Column<int>(type: "integer", nullable: false),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    LastSearchedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_search_history", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "search_query_stats",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    NormalizedQuery = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    DisplayQuery = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    SearchCount = table.Column<long>(type: "bigint", nullable: false),
                    LastResultCount = table.Column<int>(type: "integer", nullable: false),
                    LastSearchedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_search_query_stats", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_search_history_UserId_LastSearchedAtUtc",
                table: "search_history",
                columns: new[] { "UserId", "LastSearchedAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_search_history_UserId_NormalizedQuery",
                table: "search_history",
                columns: new[] { "UserId", "NormalizedQuery" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_search_query_stats_NormalizedQuery",
                table: "search_query_stats",
                column: "NormalizedQuery",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_search_query_stats_SearchCount",
                table: "search_query_stats",
                column: "SearchCount");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "search_history");

            migrationBuilder.DropTable(
                name: "search_query_stats");
        }
    }
}
