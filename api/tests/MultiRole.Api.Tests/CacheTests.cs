using MultiRole.Api.Cache;
using Xunit;

namespace MultiRole.Api.Tests;

public class CacheTests
{
    [Fact]
    public async Task Cache_without_redis_degrades_to_noop()
    {
        var cache = new DashboardCache(null);
        Assert.Null(await cache.Get(Guid.NewGuid()));
        await cache.Set(Guid.NewGuid(), "{}");
        await cache.Invalidate(Guid.NewGuid());
    }

    [Fact]
    public void Cache_key_is_scoped_per_user()
    {
        var a = Guid.NewGuid();
        var b = Guid.NewGuid();
        Assert.NotEqual(DashboardCache.KeyFor(a), DashboardCache.KeyFor(b));
        Assert.StartsWith("dash:", DashboardCache.KeyFor(a));
    }
}
