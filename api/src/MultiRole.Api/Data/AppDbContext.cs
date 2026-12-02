using Microsoft.EntityFrameworkCore;
using MultiRole.Api.Domain;

namespace MultiRole.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<ServiceRequest> ServiceRequests => Set<ServiceRequest>();
    public DbSet<RequestApproval> RequestApprovals => Set<RequestApproval>();
    public DbSet<Notification> Notifications => Set<Notification>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>(entity =>
        {
            entity.HasIndex(u => u.Email).IsUnique();
            entity.Property(u => u.Role).HasConversion<string>().HasMaxLength(20);
            entity.Property(u => u.Email).HasMaxLength(320);
            entity.Property(u => u.Name).HasMaxLength(200);
        });
        modelBuilder.Entity<Product>(entity =>
        {
            entity.Property(p => p.Name).HasMaxLength(200);
            entity.Property(p => p.Price).HasPrecision(12, 2);
        });
        modelBuilder.Entity<ServiceRequest>(entity =>
        {
            entity.Property(r => r.Status).HasConversion<string>().HasMaxLength(20);
            entity.HasOne(r => r.Customer).WithMany().HasForeignKey(r => r.CustomerId);
            entity.HasOne(r => r.Product).WithMany().HasForeignKey(r => r.ProductId);
        });
        modelBuilder.Entity<RequestApproval>(entity =>
        {
            entity.HasOne(a => a.Request).WithMany().HasForeignKey(a => a.RequestId);
            entity.HasOne(a => a.Manager).WithMany().HasForeignKey(a => a.ManagerId);
        });
        modelBuilder.Entity<Notification>(entity =>
        {
            entity.Property(n => n.Type).HasMaxLength(50);
            entity.HasOne(n => n.User).WithMany().HasForeignKey(n => n.UserId);
        });
    }
}
