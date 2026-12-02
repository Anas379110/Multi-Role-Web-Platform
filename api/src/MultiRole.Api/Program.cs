using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using MultiRole.Api.Auth;
using MultiRole.Api.Data;
using MultiRole.Api.Domain;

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
});

builder.Services.AddHealthChecks();
builder.Services.AddScoped<JwtTokenService>();

var connectionString = builder.Configuration.GetConnectionString("Postgres");
if (!string.IsNullOrWhiteSpace(connectionString))
    builder.Services.AddDbContext<AppDbContext>(o => o.UseNpgsql(connectionString));
else
    builder.Services.AddDbContext<AppDbContext>(o => o.UseInMemoryDatabase("multirole-dev"));

var app = builder.Build();

// Seed the first admin only from environment configuration; never committed.
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.EnsureCreated();
    var adminEmail = app.Configuration["Seed:AdminEmail"];
    var adminPassword = app.Configuration["Seed:AdminPassword"];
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

var users = app.MapGroup("/users").RequireAuthorization(RolePolicies.Admin);

users.MapGet("/", (AppDbContext db) =>
    Results.Ok(db.Users.OrderBy(u => u.CreatedAt)
        .Select(u => new UserSummary(u.Id, u.Name, u.Email, u.Role.ToString(), u.CreatedAt))
        .ToList()));

users.MapPatch("/{id:guid}/role", async (Guid id, UpdateRoleRequest request, AppDbContext db) =>
{
    if (!Enum.TryParse<Role>(request.Role, ignoreCase: true, out var role))
        return Results.BadRequest(new { error = "Unknown role." });
    var user = await db.Users.FindAsync(id);
    if (user is null)
        return Results.NotFound();
    user.Role = role;
    user.UpdatedAt = DateTime.UtcNow;
    await db.SaveChangesAsync();
    return Results.Ok(new UserSummary(user.Id, user.Name, user.Email, user.Role.ToString(), user.CreatedAt));
});

app.Run();

public sealed record RegisterRequest(string Name, string Email, string Password);
public sealed record LoginRequest(string Email, string Password);
public sealed record UpdateRoleRequest(string Role);
public sealed record AuthResponse(string Token, Guid UserId, string Name, string Email, string Role);
public sealed record UserSummary(Guid Id, string Name, string Email, string Role, DateTime CreatedAt);

public partial class Program { }
