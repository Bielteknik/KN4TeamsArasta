using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Arasta.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddVendorStoreExtendedFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "CoverMediaAssetId",
                table: "catalog_stores",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "GalleryImagesJson",
                table: "catalog_stores",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<Guid>(
                name: "LogoMediaAssetId",
                table: "catalog_stores",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SeoDescription",
                table: "catalog_stores",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SeoTitle",
                table: "catalog_stores",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ShippingPolicy",
                table: "catalog_stores",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SocialLinksJson",
                table: "catalog_stores",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "StoreAddress",
                table: "catalog_stores",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SupportEmail",
                table: "catalog_stores",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SupportPhone",
                table: "catalog_stores",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CoverMediaAssetId",
                table: "catalog_stores");

            migrationBuilder.DropColumn(
                name: "GalleryImagesJson",
                table: "catalog_stores");

            migrationBuilder.DropColumn(
                name: "LogoMediaAssetId",
                table: "catalog_stores");

            migrationBuilder.DropColumn(
                name: "SeoDescription",
                table: "catalog_stores");

            migrationBuilder.DropColumn(
                name: "SeoTitle",
                table: "catalog_stores");

            migrationBuilder.DropColumn(
                name: "ShippingPolicy",
                table: "catalog_stores");

            migrationBuilder.DropColumn(
                name: "SocialLinksJson",
                table: "catalog_stores");

            migrationBuilder.DropColumn(
                name: "StoreAddress",
                table: "catalog_stores");

            migrationBuilder.DropColumn(
                name: "SupportEmail",
                table: "catalog_stores");

            migrationBuilder.DropColumn(
                name: "SupportPhone",
                table: "catalog_stores");
        }
    }
}
