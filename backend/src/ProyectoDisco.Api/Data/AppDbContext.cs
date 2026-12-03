using Microsoft.EntityFrameworkCore;
using ProyectoDisco.Api.Models;

namespace ProyectoDisco.Api.Data;

// El DbContext es la "puerta" a la base de datos: cada DbSet es una tabla.
// Constructor primario (C# 12): el parámetro "options" se pasa directamente a la clase base.
public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Disc> Discs => Set<Disc>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Disc>(disc =>
        {
            disc.Property(d => d.Title).HasMaxLength(200);
            disc.Property(d => d.Artist).HasMaxLength(200);
            disc.Property(d => d.Genre).HasMaxLength(100);
            disc.Property(d => d.Label).HasMaxLength(200);
            disc.Property(d => d.Price).HasPrecision(10, 2);
            disc.Property(d => d.CoverUrl).HasMaxLength(500);

            // Guardamos los enums como texto ("Vinyl") en vez de número (0): más legible en la BD.
            disc.Property(d => d.Format).HasConversion<string>().HasMaxLength(20);
            disc.Property(d => d.Condition).HasConversion<string>().HasMaxLength(20);

            disc.HasIndex(d => d.Artist);

            // Índice ÚNICO filtrado: no puede haber dos discos con el mismo ejemplar de Discogs,
            // pero los discos sin vínculo (NULL) no entran en el índice y pueden ser muchos.
            disc.HasIndex(d => d.DiscogsInstanceId)
                .IsUnique()
                .HasFilter("\"DiscogsInstanceId\" IS NOT NULL");
        });
    }
}
