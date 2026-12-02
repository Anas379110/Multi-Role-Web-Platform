using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using MultiRole.Api.Auth;
using MultiRole.Api.Cache;
using MultiRole.Api.Data;
using MultiRole.Api.Domain;
using TaskStatus = MultiRole.Api.Domain.TaskStatus;

var builder = WebApplication.CreateBuilder(args);

var signingKey = builder.Configuration["Jwt:SigningKey"];
if (string.IsNullOrWhiteSpace(signingKey) && builder.Environment.IsProduction())
    throw new InvalidOperationException("Jwt:SigningKey is required in production.");
signingKey ??= "dev-only-signing-key-not-for-production-use-0123456789abcdef";

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateIssuerSigningKey = true,
            ValidateLifetime = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"] ?? "multirole-api",
            ValidAudience = builder.Configuration["Jwt:Audience"] ?? "multirole-web",
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKey)),
        };
    });

builder.Services.AddAuthorization(options =>
{
    foreach (var role in RolePolicies.All)
        options.AddPolicy(role, policy => policy.RequireRole(role));
    options.AddPolicy("ManagerOrAdmin", policy => policy.RequireRole("Manager", "Admin"));
});

builder.Services.AddHealthChecks();
builder.Services.AddScoped<JwtTokenService>();
builder.Services.AddSingleton<StackExchange.Redis.IConnectionMultiplexer?>(_ =>
{
    var cs = builder.Configuration["Redis:ConnectionString"];
    if (string.IsNullOrWhiteSpace(cs) && builder.Environment.IsProduction()) cs = "localhost:6379";
    if (string.IsNullOrWhiteSpace(cs)) return null;
    var options = StackExchange.Redis.ConfigurationOptions.Parse(cs);
    options.AbortOnConnectFail = false;
    options.ConnectTimeout = 3000;
    return StackExchange.Redis.ConnectionMultiplexer.Connect(options);
});
builder.Services.AddSingleton<DashboardCache>();

var connectionString = builder.Configuration.GetConnectionString("Postgres");
if (!string.IsNullOrWhiteSpace(connectionString))
    builder.Services.AddDbContext<AppDbContext>(o => o.UseNpgsql(connectionString));
else
    builder.Services.AddDbContext<AppDbContext>(o => o.UseInMemoryDatabase("multirole-dev"));

builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins((builder.Configuration["Cors:Origins"] ?? "http://localhost:3000").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
    .AllowAnyHeader()
    .AllowAnyMethod()));

var app = builder.Build();

app.UseCors();

app.Use(async (context, next) =>
{
    try
    {
        await next();
    }
    catch (Exception ex)
    {
        await TelegramAlert.Send(app.Configuration, $"multirole-api error: {ex.GetType().Name} on {context.Request.Path}");
        throw;
    }
});

// Seed the first admin only from environment configuration; never committed.
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.EnsureCreated();
    var adminEmail = app.Configuration["Seed:AdminEmail"];
    var adminPassword = app.Configuration["Seed:AdminPassword"];
    if (app.Configuration["Seed:DemoData"] == "true" && !db.Products.Any())
    {
        db.Products.AddRange(
            new Product { Name = "Operations audit", Description = "A structured review of one business workflow with a written findings report.", Price = 1200m },
            new Product { Name = "Process automation setup", Description = "Configuration of one automated approval or notification flow.", Price = 2400m },
            new Product { Name = "Monthly operations support", Description = "Ongoing support retainer for one department, billed monthly.", Price = 900m });
        var demoPassword = app.Configuration["Seed:DemoPassword"] ?? adminPassword;
        if (!string.IsNullOrWhiteSpace(demoPassword) && db.Users.Count(u => u.Role != Role.Admin) == 0)
        {
            db.Users.AddRange(
                new User { Name = "Omar Khaled", Email = "omar.khaled@masar-operations.example", PasswordHash = PasswordHasher.Hash(demoPassword), Role = Role.Manager },
                new User { Name = "Rana Saleh", Email = "rana.saleh@masar-operations.example", PasswordHash = PasswordHasher.Hash(demoPassword), Role = Role.Employee },
                new User { Name = "Fadi Nasser", Email = "fadi.nasser@masar-operations.example", PasswordHash = PasswordHasher.Hash(demoPassword), Role = Role.Customer });
        }
        db.SaveChanges();
    }
    if (!string.IsNullOrWhiteSpace(adminEmail) && !string.IsNullOrWhiteSpace(adminPassword)
        && !db.Users.Any(u => u.Role == Role.Admin))
    {
        db.Users.Add(new User
        {
            Name = "Administrator",
            Email = adminEmail,
            PasswordHash = PasswordHasher.Hash(adminPassword),
            Role = Role.Admin,
        });
        db.SaveChanges();
    }
}

app.UseAuthentication();
app.UseAuthorization();

app.MapHealthChecks("/health");
app.MapGet("/", () => Results.Ok(new { service = "multirole-api", status = "ok" }));

app.MapPost("/auth/register", async (RegisterRequest request, AppDbContext db, JwtTokenService tokens) =>
{
    var email = request.Email.Trim().ToLowerInvariant();
    if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(email) || request.Password.Length < 8)
        return Results.BadRequest(new { error = "Name, a valid email and a password of at least 8 characters are required." });
    if (db.Users.Any(u => u.Email == email))
        return Results.Conflict(new { error = "A user with this email already exists." });

    var user = new User
    {
        Name = request.Name.Trim(),
        Email = email,
        PasswordHash = PasswordHasher.Hash(request.Password),
        Role = Role.Customer,
    };
    db.Users.Add(user);
    await db.SaveChangesAsync();
    return Results.Created($"/users/{user.Id}", new AuthResponse(tokens.CreateToken(user), user.Id, user.Name, user.Email, user.Role.ToString()));
});

app.MapPost("/auth/login", async (LoginRequest request, AppDbContext db, JwtTokenService tokens) =>
{
    var email = request.Email.Trim().ToLowerInvariant();
    var user = db.Users.SingleOrDefault(u => u.Email == email);
    if (user is null || !PasswordHasher.Verify(request.Password, user.PasswordHash))
        return Results.Unauthorized();
    return Results.Ok(new AuthResponse(tokens.CreateToken(user), user.Id, user.Name, user.Email, user.Role.ToString()));
});

app.MapGet("/users/employees", (AppDbContext db) =>
    Results.Ok(db.Users.Where(u => u.Role == Role.Employee)
        .Select(u => new EmployeeSummary(u.Id, u.Name)).ToList()))
    .RequireAuthorization("ManagerOrAdmin");

var users = app.MapGroup("/users").RequireAuthorization(RolePolicies.Admin);

users.MapGet("/", (AppDbContext db) =>
    Results.Ok(db.Users.OrderBy(u => u.CreatedAt)
        .Select(u => new UserSummary(u.Id, u.Name, u.Email, u.Role.ToString(), u.CreatedAt))
        .ToList()));

users.MapPatch("/{id:guid}/role", async (Guid id, UpdateRoleRequest request, HttpContext http, AppDbContext db) =>
{
    if (!Enum.TryParse<Role>(request.Role, ignoreCase: true, out var role))
        return Results.BadRequest(new { error = "Unknown role." });
    var user = await db.Users.FindAsync(id);
    if (user is null)
        return Results.NotFound();
    user.Role = role;
    user.UpdatedAt = DateTime.UtcNow;
    db.AuditEntries.Add(new AuditEntry { ActorId = http.User.UserId(), Action = "role_change", EntityType = "user", EntityId = id, Detail = role.ToString() });
    await db.SaveChangesAsync();
    return Results.Ok(new UserSummary(user.Id, user.Name, user.Email, user.Role.ToString(), user.CreatedAt));
});

var products = app.MapGroup("/products").RequireAuthorization();

products.MapGet("/", (AppDbContext db) =>
    Results.Ok(db.Products.Where(p => p.Active)
        .Select(p => new ProductSummary(p.Id, p.Name, p.Description, p.Price))
        .ToList()));

products.MapPost("/", async (CreateProductRequest request, AppDbContext db) =>
{
    if (string.IsNullOrWhiteSpace(request.Name) || request.Price < 0)
        return Results.BadRequest(new { error = "A name and a non-negative price are required." });
    var product = new Product
    {
        Name = request.Name.Trim(),
        Description = request.Description?.Trim() ?? "",
        Price = request.Price,
    };
    db.Products.Add(product);
    await db.SaveChangesAsync();
    return Results.Created($"/products/{product.Id}", new ProductSummary(product.Id, product.Name, product.Description, product.Price));
}).RequireAuthorization("ManagerOrAdmin");

var requests = app.MapGroup("/requests").RequireAuthorization();

requests.MapPost("/", async (CreateServiceRequestRequest request, HttpContext http, AppDbContext db) =>
{
    var customerId = Guid.Parse(http.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
        ?? http.User.FindFirst("sub")!.Value);
    var product = await db.Products.FindAsync(request.ProductId);
    if (product is null || !product.Active)
        return Results.BadRequest(new { error = "Unknown or inactive product." });
    if (request.Quantity < 1)
        return Results.BadRequest(new { error = "Quantity must be at least 1." });

    var serviceRequest = new ServiceRequest
    {
        CustomerId = customerId,
        ProductId = product.Id,
        Quantity = request.Quantity,
    };
    db.ServiceRequests.Add(serviceRequest);
    await db.SaveChangesAsync();
    return Results.Created($"/requests/{serviceRequest.Id}", ToDto(serviceRequest, product.Name));
});

requests.MapGet("/mine", (HttpContext http, AppDbContext db) =>
{
    var customerId = Guid.Parse(http.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
        ?? http.User.FindFirst("sub")!.Value);
    return Results.Ok(db.ServiceRequests.Where(r => r.CustomerId == customerId)
        .OrderByDescending(r => r.CreatedAt)
        .Include(r => r.Product)
        .Include(r => r.Customer)
        .AsEnumerable()
        .Select(r => ToDto(r, r.Product.Name))
        .ToList());
});

requests.MapGet("/", (AppDbContext db) =>
    Results.Ok(db.ServiceRequests.OrderByDescending(r => r.CreatedAt)
        .Include(r => r.Product)
        .Include(r => r.Customer)
        .AsEnumerable()
        .Select(r => ToDto(r, r.Product.Name))
        .ToList()))
    .RequireAuthorization("ManagerOrAdmin");

requests.MapPost("/{id:guid}/decision", async (Guid id, DecideRequest request, HttpContext http, AppDbContext db) =>
{
    var managerId = Guid.Parse(http.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
        ?? http.User.FindFirst("sub")!.Value);
    var serviceRequest = await db.ServiceRequests.Include(r => r.Product).SingleOrDefaultAsync(r => r.Id == id);
    if (serviceRequest is null)
        return Results.NotFound();
    if (serviceRequest.Status != RequestStatus.Pending)
        return Results.Conflict(new { error = "This request has already been decided." });

    serviceRequest.Status = request.Approve ? RequestStatus.Approved : RequestStatus.Rejected;
    serviceRequest.UpdatedAt = DateTime.UtcNow;
    db.RequestApprovals.Add(new RequestApproval
    {
        RequestId = serviceRequest.Id,
        ManagerId = managerId,
        Approved = request.Approve,
        Note = request.Note?.Trim() ?? "",
    });
    db.AuditEntries.Add(new AuditEntry { ActorId = managerId, Action = request.Approve ? "request_approved" : "request_rejected", EntityType = "request", EntityId = id, Detail = request.Note ?? "" });
    db.Notifications.Add(new Notification
    {
        UserId = serviceRequest.CustomerId,
        Type = "request_decision",
        Message = $"Your request for {serviceRequest.Product.Name} was {(request.Approve ? "approved" : "rejected")}.",
    });
    await db.SaveChangesAsync();
    return Results.Ok(ToDto(serviceRequest, serviceRequest.Product.Name));
}).RequireAuthorization("ManagerOrAdmin");

var notifications = app.MapGroup("/notifications").RequireAuthorization();

notifications.MapGet("/mine", (HttpContext http, AppDbContext db) =>
{
    var userId = Guid.Parse(http.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
        ?? http.User.FindFirst("sub")!.Value);
    return Results.Ok(db.Notifications.Where(n => n.UserId == userId)
        .OrderByDescending(n => n.CreatedAt)
        .Select(n => new NotificationDto(n.Id, n.Type, n.Message, n.Read, n.CreatedAt))
        .ToList());
});

notifications.MapPost("/{id:guid}/read", async (Guid id, HttpContext http, AppDbContext db) =>
{
    var userId = Guid.Parse(http.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
        ?? http.User.FindFirst("sub")!.Value);
    var notification = await db.Notifications.FindAsync(id);
    if (notification is null || notification.UserId != userId)
        return Results.NotFound();
    notification.Read = true;
    await db.SaveChangesAsync();
    return Results.NoContent();
});

var projects = app.MapGroup("/projects").RequireAuthorization();

projects.MapGet("/", (HttpContext http, AppDbContext db) =>
{
    var role = http.User.Role();
    var query = db.Projects.AsQueryable();
    if (role == "Employee")
    {
        var userId = http.User.UserId();
        var assignedIds = db.ProjectAssignments.Where(a => a.EmployeeId == userId).Select(a => a.ProjectId);
        query = query.Where(p => assignedIds.Contains(p.Id));
    }
    return Results.Ok(query.OrderByDescending(p => p.CreatedAt).AsEnumerable()
        .Select(p => new ProjectDto(p.Id, p.Name, p.Description, p.Status.ToString(), p.Progress)).ToList());
});

projects.MapPost("/", async (CreateProjectRequest request, HttpContext http, AppDbContext db) =>
{
    if (string.IsNullOrWhiteSpace(request.Name))
        return Results.BadRequest(new { error = "A name is required." });
    var project = new Project { Name = request.Name.Trim(), Description = request.Description?.Trim() ?? "" };
    db.Projects.Add(project);
    db.AuditEntries.Add(new AuditEntry { ActorId = http.User.UserId(), Action = "project_created", EntityType = "project", EntityId = project.Id, Detail = project.Name });
    await db.SaveChangesAsync();
    return Results.Created($"/projects/{project.Id}", new ProjectDto(project.Id, project.Name, project.Description, project.Status.ToString(), project.Progress));
}).RequireAuthorization("ManagerOrAdmin");

projects.MapPatch("/{id:guid}", async (Guid id, UpdateProjectRequest request, AppDbContext db) =>
{
    var project = await db.Projects.FindAsync(id);
    if (project is null) return Results.NotFound();
    if (request.Progress is { } progress)
    {
        if (progress < 0 || progress > 100)
            return Results.BadRequest(new { error = "Progress must be between 0 and 100." });
        project.Progress = progress;
    }
    if (request.Status is { } status)
    {
        if (!Enum.TryParse<ProjectStatus>(status, ignoreCase: true, out var parsed))
            return Results.BadRequest(new { error = "Unknown status." });
        project.Status = parsed;
    }
    project.UpdatedAt = DateTime.UtcNow;
    await db.SaveChangesAsync();
    return Results.Ok(new ProjectDto(project.Id, project.Name, project.Description, project.Status.ToString(), project.Progress));
}).RequireAuthorization("ManagerOrAdmin");

projects.MapPost("/{id:guid}/assign", async (Guid id, AssignRequest request, AppDbContext db) =>
{
    var project = await db.Projects.FindAsync(id);
    if (project is null) return Results.NotFound(new { error = "Unknown project." });
    var employee = await db.Users.FindAsync(request.EmployeeId);
    if (employee is null || employee.Role != Role.Employee)
        return Results.BadRequest(new { error = "Unknown employee." });
    if (db.ProjectAssignments.Any(a => a.ProjectId == id && a.EmployeeId == request.EmployeeId))
        return Results.Conflict(new { error = "Employee is already assigned." });
    db.ProjectAssignments.Add(new ProjectAssignment
    {
        ProjectId = id,
        EmployeeId = request.EmployeeId,
        RoleOnProject = request.RoleOnProject?.Trim() ?? "",
    });
    db.Notifications.Add(new Notification
    {
        UserId = request.EmployeeId,
        Type = "project_assignment",
        Message = $"You were assigned to project {project.Name}.",
    });
    await db.SaveChangesAsync();
    return Results.NoContent();
}).RequireAuthorization("ManagerOrAdmin");

projects.MapPost("/{id:guid}/tasks", async (Guid id, CreateTaskRequest request, HttpContext http, AppDbContext db, DashboardCache cache) =>
{
    var project = await db.Projects.FindAsync(id);
    if (project is null) return Results.NotFound(new { error = "Unknown project." });
    var assignee = await db.Users.FindAsync(request.AssigneeId);
    if (assignee is null) return Results.BadRequest(new { error = "Unknown assignee." });
    if (string.IsNullOrWhiteSpace(request.Title))
        return Results.BadRequest(new { error = "A title is required." });
    var task = new ProjectTask
    {
        ProjectId = id,
        AssigneeId = request.AssigneeId,
        Title = request.Title.Trim(),
        DueDate = request.DueDate,
    };
    db.ProjectTasks.Add(task);
    db.Notifications.Add(new Notification
    {
        UserId = request.AssigneeId,
        Type = "task_assigned",
        Message = $"New task in {project.Name}: {task.Title}.",
    });
    await db.SaveChangesAsync();
    await cache.Invalidate(request.AssigneeId);
    return Results.Created($"/tasks/{task.Id}", new TaskDto(task.Id, task.ProjectId, task.Title, task.Status.ToString(), task.DueDate));
}).RequireAuthorization("ManagerOrAdmin");

var tasks = app.MapGroup("/tasks").RequireAuthorization();

tasks.MapGet("/mine", (HttpContext http, AppDbContext db) =>
{
    var userId = http.User.UserId();
    return Results.Ok(db.ProjectTasks.Where(t => t.AssigneeId == userId)
        .OrderBy(t => t.DueDate).AsEnumerable()
        .Select(t => new TaskDto(t.Id, t.ProjectId, t.Title, t.Status.ToString(), t.DueDate)).ToList());
});

tasks.MapPatch("/{id:guid}/status", async (Guid id, UpdateTaskStatusRequest request, HttpContext http, AppDbContext db, DashboardCache cache) =>
{
    if (!Enum.TryParse<TaskStatus>(request.Status, ignoreCase: true, out var status))
        return Results.BadRequest(new { error = "Unknown status." });
    var task = await db.ProjectTasks.FindAsync(id);
    if (task is null) return Results.NotFound();
    var userId = http.User.UserId();
    var role = http.User.Role();
    if (task.AssigneeId != userId && role is not ("Manager" or "Admin"))
        return Results.Forbid();
    task.Status = status;
    await db.SaveChangesAsync();
    await cache.Invalidate(task.AssigneeId);
    return Results.Ok(new TaskDto(task.Id, task.ProjectId, task.Title, task.Status.ToString(), task.DueDate));
});

app.MapGet("/dashboard/mine", async (HttpContext http, AppDbContext db, DashboardCache cache) =>
{
    var userId = http.User.UserId();
    var cached = await cache.Get(userId);
    if (cached is not null) return Results.Content(cached, "application/json");

    var role = http.User.Role() ?? "Customer";
    object payload = role switch
    {
        "Admin" => new
        {
            role,
            users = db.Users.Count(),
            products = db.Products.Count(p => p.Active),
            pendingRequests = db.ServiceRequests.Count(r => r.Status == RequestStatus.Pending),
            activeProjects = db.Projects.Count(p => p.Status == ProjectStatus.Active),
        },
        "Manager" => new
        {
            role,
            pendingRequests = db.ServiceRequests.Count(r => r.Status == RequestStatus.Pending),
            activeProjects = db.Projects.Count(p => p.Status == ProjectStatus.Active),
            openTasks = db.ProjectTasks.Count(t => t.Status != TaskStatus.Done),
        },
        "Employee" => new
        {
            role,
            openTasks = db.ProjectTasks.Count(t => t.AssigneeId == userId && t.Status != TaskStatus.Done),
            projects = db.ProjectAssignments.Count(a => a.EmployeeId == userId),
            unreadNotifications = db.Notifications.Count(n => n.UserId == userId && !n.Read),
        },
        _ => new
        {
            role,
            myRequests = db.ServiceRequests.Count(r => r.CustomerId == userId),
            pendingRequests = db.ServiceRequests.Count(r => r.CustomerId == userId && r.Status == RequestStatus.Pending),
            unreadNotifications = db.Notifications.Count(n => n.UserId == userId && !n.Read),
        },
    };
    var json = System.Text.Json.JsonSerializer.Serialize(payload);
    await cache.Set(userId, json);
    return Results.Content(json, "application/json");
});

var reports = app.MapGroup("/reports").RequireAuthorization("ManagerOrAdmin");

reports.MapPost("/generate", async (HttpContext http, AppDbContext db) =>
{
    var role = http.User.Role() ?? "Manager";
    var scope = role == "Admin" ? "Admin" : "Manager";
    var entries = new[]
    {
        new DashboardReport { RoleScope = scope, MetricKey = "pending_requests", Value = db.ServiceRequests.Count(r => r.Status == RequestStatus.Pending).ToString() },
        new DashboardReport { RoleScope = scope, MetricKey = "active_projects", Value = db.Projects.Count(p => p.Status == ProjectStatus.Active).ToString() },
        new DashboardReport { RoleScope = scope, MetricKey = "open_tasks", Value = db.ProjectTasks.Count(t => t.Status != TaskStatus.Done).ToString() },
        new DashboardReport { RoleScope = scope, MetricKey = "total_users", Value = db.Users.Count().ToString() },
    };
    db.DashboardReports.AddRange(entries);
    await db.SaveChangesAsync();
    return Results.Ok(entries.Select(e => new ReportDto(e.MetricKey, e.Value, e.GeneratedAt)));
});

reports.MapGet("/", (AppDbContext db) =>
    Results.Ok(db.DashboardReports.OrderByDescending(r => r.GeneratedAt).Take(100)
        .Select(r => new ReportDto(r.MetricKey, r.Value, r.GeneratedAt)).ToList()));


requests.MapGet("/{id:guid}/comments", (Guid id, HttpContext http, AppDbContext db) =>
{
    var serviceRequest = db.ServiceRequests.Find(id);
    if (serviceRequest is null) return Results.NotFound();
    var userId = http.User.UserId();
    var role = http.User.Role();
    if (serviceRequest.CustomerId != userId && role is not ("Manager" or "Admin"))
        return Results.Forbid();
    return Results.Ok(db.RequestComments.Where(c => c.RequestId == id)
        .OrderBy(c => c.CreatedAt).Include(c => c.Author).AsEnumerable()
        .Select(c => new CommentDto(c.Id, c.Author.Name, c.Body, c.CreatedAt)).ToList());
});

requests.MapPost("/{id:guid}/comments", async (Guid id, AddCommentRequest request, HttpContext http, AppDbContext db) =>
{
    var serviceRequest = db.ServiceRequests.Find(id);
    if (serviceRequest is null) return Results.NotFound();
    var userId = http.User.UserId();
    var role = http.User.Role();
    if (serviceRequest.CustomerId != userId && role is not ("Manager" or "Admin"))
        return Results.Forbid();
    if (string.IsNullOrWhiteSpace(request.Body))
        return Results.BadRequest(new { error = "A comment body is required." });
    var comment = new RequestComment { RequestId = id, AuthorId = userId, Body = request.Body.Trim() };
    db.RequestComments.Add(comment);
    var notifyUserId = serviceRequest.CustomerId == userId
        ? db.Users.Where(u => u.Role == Role.Manager || u.Role == Role.Admin).Select(u => u.Id).FirstOrDefault()
        : serviceRequest.CustomerId;
    if (notifyUserId != Guid.Empty)
        db.Notifications.Add(new Notification
        {
            UserId = notifyUserId,
            Type = "request_comment",
            Message = "New comment on a request.",
        });
    await db.SaveChangesAsync();
    var author = db.Users.Find(userId)!;
    return Results.Created($"/requests/{id}/comments/{comment.Id}", new CommentDto(comment.Id, author.Name, comment.Body, comment.CreatedAt));
});

app.MapGet("/audit", (HttpContext http, AppDbContext db) =>
    Results.Ok(db.AuditEntries.OrderByDescending(e => e.CreatedAt).Take(200)
        .Select(e => new AuditDto(e.Action, e.EntityType, e.EntityId, e.Detail, e.CreatedAt)).ToList()))
    .RequireAuthorization(RolePolicies.Admin);

static ServiceRequestDto ToDto(ServiceRequest r, string productName) =>
    new(r.Id, r.CustomerId, r.Customer?.Name ?? "", productName, r.Quantity, r.Status.ToString(), r.CreatedAt);

app.Run();

public sealed record CreateProjectRequest(string Name, string? Description);
public sealed record UpdateProjectRequest(int? Progress, string? Status);
public sealed record AssignRequest(Guid EmployeeId, string? RoleOnProject);
public sealed record CreateTaskRequest(string Title, Guid AssigneeId, DateTime? DueDate);
public sealed record UpdateTaskStatusRequest(string Status);
public sealed record ProjectDto(Guid Id, string Name, string Description, string Status, int Progress);
public sealed record TaskDto(Guid Id, Guid ProjectId, string Title, string Status, DateTime? DueDate);
public sealed record ReportDto(string MetricKey, string Value, DateTime GeneratedAt);

public sealed record CreateProductRequest(string Name, string? Description, decimal Price);
public sealed record ProductSummary(Guid Id, string Name, string Description, decimal Price);
public sealed record CreateServiceRequestRequest(Guid ProductId, int Quantity);
public sealed record DecideRequest(bool Approve, string? Note);
public sealed record ServiceRequestDto(Guid Id, Guid CustomerId, string CustomerName, string Product, int Quantity, string Status, DateTime CreatedAt);
public sealed record NotificationDto(Guid Id, string Type, string Message, bool Read, DateTime CreatedAt);

public sealed record RegisterRequest(string Name, string Email, string Password);
public sealed record LoginRequest(string Email, string Password);
public sealed record UpdateRoleRequest(string Role);
public sealed record AuthResponse(string Token, Guid UserId, string Name, string Email, string Role);
public sealed record UserSummary(Guid Id, string Name, string Email, string Role, DateTime CreatedAt);

public sealed record AddCommentRequest(string Body);
public sealed record CommentDto(Guid Id, string Author, string Body, DateTime CreatedAt);
public sealed record AuditDto(string Action, string EntityType, Guid EntityId, string Detail, DateTime CreatedAt);

public sealed record EmployeeSummary(Guid Id, string Name);

public partial class Program { }
