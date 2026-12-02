using Microsoft.EntityFrameworkCore;
using MultiRole.Api.Domain;

namespace MultiRole.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>(entity =>
        {
            entity.HasIndex(u => u.Email).IsUnique();
            entity.Property(u => u.Role).HasConversion<string>().HasMaxLength(20);
            entity.Property(u => u.Email).HasMaxLength(320);
            entity.Property(u => u.Name).HasMaxLength(200);
        });
    }
}
