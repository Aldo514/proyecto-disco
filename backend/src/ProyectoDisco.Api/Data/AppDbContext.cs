using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using ProyectoDisco.Api.Models;

namespace ProyectoDisco.Api.Data;

// El DbContext es la "puerta" a la base de datos: cada DbSet es una tabla.
// Constructor primario (C# 12): el parámetro "options" se pasa directamente a la clase base.
//
// IdentityDbContext<AppUser> añade por sí solo las tablas de ASP.NET Core Identity (AspNetUsers,
// AspNetRoles, AspNetUserClaims...). Es el equivalente moderno de las tablas de Membership/Identity
// de ASP.NET clásico.
//
// IDataProtectionKeyContext permite guardar en la BD las claves de "Data Protection", el sistema que
// cifra cookies (y, más adelante, los tokens de Discogs de cada usuario).
public class AppDbContext(DbContextOptions<AppDbContext> options)
    : IdentityDbContext<AppUser>(options), IDataProtectionKeyContext
{
    public DbSet<Disc> Discs => Set<Disc>();

    // Cuentas de Discogs vinculadas por OAuth (una por usuario).
    public DbSet<DiscogsAccount> DiscogsAccounts => Set<DiscogsAccount>();

    // Tabla DataProtectionKeys (exigida por IDataProtectionKeyContext).
    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // IMPORTANTE: llamar a la base; es ahí donde Identity configura sus tablas.
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<DiscogsAccount>(account =>
        {
            account.HasKey(a => a.UserId);
            account.Property(a => a.DiscogsUsername).HasMaxLength(100);
            // Si se borra el usuario, se borra su cuenta vinculada (cascada).
            account.HasOne(a => a.User)
                .WithOne()
                .HasForeignKey<DiscogsAccount>(a => a.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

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
            // HasDefaultValue pone DEFAULT 'Owned' en la columna: los discos que ya existían al aplicar
            // la migración quedan como Owned (en la colección).
            disc.Property(d => d.Status).HasConversion<string>().HasMaxLength(20).HasDefaultValue(DiscStatus.Owned);
            disc.Property(d => d.Priority).HasConversion<string>().HasMaxLength(20);

            // Relación con el usuario: si se borra el usuario, se borran sus discos (cascada).
            // La navegación es opcional (UserId nullable) por los discos anteriores a las cuentas.
            disc.HasOne(d => d.User)
                .WithMany()
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // Casi todas las consultas filtran por usuario, luego por estado (colección o deseos) y ordenan
            // por artista. Un índice compuesto sirve también a sus prefijos: (UserId) y (UserId, Status)
            // quedan cubiertos, así que sustituye al antiguo (UserId, Artist) sin necesitar otro índice más.
            disc.HasIndex(d => new { d.UserId, d.Status, d.Artist });

            // Índice ÚNICO compuesto y filtrado: un mismo usuario no puede tener dos discos con el mismo
            // ejemplar de Discogs (dos usuarios distintos sí pueden tener el mismo ejemplar).
            // Los discos sin vínculo (NULL) no entran en el índice y pueden ser muchos.
            disc.HasIndex(d => new { d.UserId, d.DiscogsInstanceId })
                .IsUnique()
                .HasFilter("\"DiscogsInstanceId\" IS NOT NULL");
        });
    }
}
