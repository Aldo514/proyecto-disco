using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ProyectoDisco.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddDiscogsFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "DiscogsInstanceId",
                table: "Discs",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "DiscogsReleaseId",
                table: "Discs",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Label",
                table: "Discs",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Discs_DiscogsInstanceId",
                table: "Discs",
                column: "DiscogsInstanceId",
                unique: true,
                filter: "\"DiscogsInstanceId\" IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Discs_DiscogsInstanceId",
                table: "Discs");

            migrationBuilder.DropColumn(
                name: "DiscogsInstanceId",
                table: "Discs");

            migrationBuilder.DropColumn(
                name: "DiscogsReleaseId",
                table: "Discs");

            migrationBuilder.DropColumn(
                name: "Label",
                table: "Discs");
        }
    }
}
