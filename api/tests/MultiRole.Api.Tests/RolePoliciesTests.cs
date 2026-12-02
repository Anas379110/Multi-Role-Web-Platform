using MultiRole.Api.Auth;
using Xunit;

namespace MultiRole.Api.Tests;

public class RolePoliciesTests
{
    [Fact]
    public void All_roles_are_distinct_and_cover_the_four_roles()
    {
        var expected = new[] { "Admin", "Manager", "Employee", "Customer" };
        Assert.Equal(expected.Length, RolePolicies.All.Distinct().Count());
        foreach (var role in expected)
            Assert.Contains(role, RolePolicies.All);
    }
}
