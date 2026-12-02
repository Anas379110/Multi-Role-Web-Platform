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
    public DbSet<Project> Projects => Set<Project>();
    public DbSet<ProjectAssignment> ProjectAssignments => Set<ProjectAssignment>();
    public DbSet<ProjectTask> ProjectTasks => Set<ProjectTask>();
    public DbSet<DashboardReport> DashboardReports => Set<DashboardReport>();
    public DbSet<RequestComment> RequestComments => Set<RequestComment>();
    public DbSet<AuditEntry> AuditEntries => Set<AuditEntry>();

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
        modelBuilder.Entity<Project>(entity =>
        {
            entity.Property(p => p.Name).HasMaxLength(200);
            entity.Property(p => p.Status).HasConversion<string>().HasMaxLength(20);
        });
        modelBuilder.Entity<ProjectAssignment>(entity =>
        {
            entity.HasIndex(a => new { a.ProjectId, a.EmployeeId }).IsUnique();
            entity.Property(a => a.RoleOnProject).HasMaxLength(100);
            entity.HasOne(a => a.Project).WithMany().HasForeignKey(a => a.ProjectId);
            entity.HasOne(a => a.Employee).WithMany().HasForeignKey(a => a.EmployeeId);
        });
        modelBuilder.Entity<ProjectTask>(entity =>
        {
            entity.Property(t => t.Title).HasMaxLength(300);
            entity.Property(t => t.Status).HasConversion<string>().HasMaxLength(20);
            entity.HasOne(t => t.Project).WithMany().HasForeignKey(t => t.ProjectId);
            entity.HasOne(t => t.Assignee).WithMany().HasForeignKey(t => t.AssigneeId);
        });
        modelBuilder.Entity<DashboardReport>(entity =>
        {
            entity.Property(r => r.RoleScope).HasMaxLength(20);
            entity.Property(r => r.MetricKey).HasMaxLength(100);
        });
        modelBuilder.Entity<RequestComment>(entity =>
        {
            entity.Property(c => c.Body).HasMaxLength(2000);
            entity.HasOne(c => c.Request).WithMany().HasForeignKey(c => c.RequestId);
            entity.HasOne(c => c.Author).WithMany().HasForeignKey(c => c.AuthorId);
        });
        modelBuilder.Entity<AuditEntry>(entity =>
        {
            entity.Property(e => e.Action).HasMaxLength(50);
            entity.Property(e => e.EntityType).HasMaxLength(50);
            entity.HasIndex(e => new { e.EntityType, e.EntityId });
        });
        modelBuilder.Entity<Notification>(entity =>
        {
            entity.Property(n => n.Type).HasMaxLength(50);
            entity.HasOne(n => n.User).WithMany().HasForeignKey(n => n.UserId);
        });
    }
}
