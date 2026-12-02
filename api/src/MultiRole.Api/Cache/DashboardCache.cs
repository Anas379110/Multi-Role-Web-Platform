using StackExchange.Redis;

namespace MultiRole.Api.Cache;

/// <summary>
/// Cache-aside wrapper for per-role dashboard payloads. Redis is ephemeral
/// by design: any failure degrades to a database read, never an error.
/// </summary>
public class DashboardCache(IConnectionMultiplexer? redis)
{
    private static readonly TimeSpan Ttl = TimeSpan.FromSeconds(60);

    public static string KeyFor(Guid userId) => $"dash:{userId}";

    public async Task<string?> Get(Guid userId)
    {
        if (redis is null) return null;
        try { return await redis.GetDatabase().StringGetAsync(KeyFor(userId)); }
        catch { return null; }
    }

    public async Task Set(Guid userId, string payload)
    {
        if (redis is null) return;
        try { await redis.GetDatabase().StringSetAsync(KeyFor(userId), payload, Ttl); }
        catch { }
    }

    public async Task Invalidate(Guid userId)
    {
        if (redis is null) return;
        try { await redis.GetDatabase().KeyDeleteAsync(KeyFor(userId)); }
        catch { }
    }
}
