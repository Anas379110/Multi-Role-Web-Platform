namespace MultiRole.Api.Auth;

/// <summary>
/// Authorization policy names, one per role. Policies require the matching
/// role claim on the JWT. Enforced in the API on every endpoint; the UI
/// only hides what a role cannot use.
/// </summary>
public static class RolePolicies
{
    public const string Admin = "Admin";
    public const string Manager = "Manager";
    public const string Employee = "Employee";
    public const string Customer = "Customer";

    public static readonly IReadOnlyList<string> All = new[] { Admin, Manager, Employee, Customer };
}
