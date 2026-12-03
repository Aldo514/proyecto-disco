using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ProyectoDisco.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddDiscogsAccounts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "DiscogsAccounts",
                columns: table => new
                {
                    UserId = table.Column<string>(type: "text", nullable: false),
                    DiscogsUsername = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    AccessTokenProtected = table.Column<string>(type: "text", nullable: false),
                    AccessTokenSecretProtected = table.Column<string>(type: "text", nullable: false),
                    ConnectedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DiscogsAccounts", x => x.UserId);
                    table.ForeignKey(
                        name: "FK_DiscogsAccounts_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "DiscogsAccounts");
        }
    }
}
