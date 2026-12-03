using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ProyectoDisco.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddWishlist : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Discs_UserId_Artist",
                table: "Discs");

            migrationBuilder.AddColumn<string>(
                name: "Priority",
                table: "Discs",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Status",
                table: "Discs",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "Owned");

            migrationBuilder.CreateIndex(
                name: "IX_Discs_UserId_Status_Artist",
                table: "Discs",
                columns: new[] { "UserId", "Status", "Artist" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Discs_UserId_Status_Artist",
                table: "Discs");

            migrationBuilder.DropColumn(
                name: "Priority",
                table: "Discs");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "Discs");

            migrationBuilder.CreateIndex(
                name: "IX_Discs_UserId_Artist",
                table: "Discs",
                columns: new[] { "UserId", "Artist" });
        }
    }
}
