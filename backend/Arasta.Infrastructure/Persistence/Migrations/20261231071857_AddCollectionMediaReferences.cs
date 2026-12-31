using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Arasta.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCollectionMediaReferences : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CardImageUrl",
                table: "catalog_collections",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<Guid>(
                name: "CardMediaAssetId",
                table: "catalog_collections",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CoverAltText",
                table: "catalog_collections",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<Guid>(
                name: "CoverMediaAssetId",
                table: "catalog_collections",
                type: "uuid",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CardImageUrl",
                table: "catalog_collections");

            migrationBuilder.DropColumn(
                name: "CardMediaAssetId",
                table: "catalog_collections");

            migrationBuilder.DropColumn(
                name: "CoverAltText",
                table: "catalog_collections");

            migrationBuilder.DropColumn(
                name: "CoverMediaAssetId",
                table: "catalog_collections");
        }
    }
}
