using Microsoft.Extensions.Configuration;
using MultiRole.Api.Auth;
using MultiRole.Api.Domain;
using Xunit;

namespace MultiRole.Api.Tests;

public class AuthTests
{
    private static JwtTokenService TokenService() => new(new ConfigurationBuilder()
        .AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Jwt:SigningKey"] = "test-signing-key-0123456789abcdef-0123456789abcdef",
        })
        .Build());

    [Fact]
    public void Password_hash_verifies_and_rejects_wrong_password()
    {
        var hash = PasswordHasher.Hash("correct-horse-battery");
        Assert.True(PasswordHasher.Verify("correct-horse-battery", hash));
        Assert.False(PasswordHasher.Verify("wrong-password", hash));
    }

    [Fact]
    public void Token_carries_user_identity_and_role_claim()
    {
        var user = new User
        {
            Name = "Layla Haddad",
            Email = "layla.haddad@example.com",
            PasswordHash = "irrelevant",
            Role = Role.Manager,
        };
        var token = TokenService().CreateToken(user);
        var parsed = new System.IdentityModel.Tokens.Jwt.JwtSecurityTokenHandler().ReadJwtToken(token);
        Assert.Equal(user.Id.ToString(), parsed.Subject);
        Assert.Contains(parsed.Claims, c => c.Type == System.Security.Claims.ClaimTypes.Role && c.Value == "Manager");
        Assert.Contains(parsed.Claims, c => c.Type == "email" && c.Value == "layla.haddad@example.com");
    }
}
