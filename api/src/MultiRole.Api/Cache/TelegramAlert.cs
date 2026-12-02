using System.Text;
using System.Text.Json;

namespace MultiRole.Api.Cache;

/// <summary>
/// Failure alerts to a private Telegram chat. Configured via
/// Telegram:BotToken and Telegram:ChatId; silently disabled when unset.
/// </summary>
public static class TelegramAlert
{
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(5) };

    public static async Task Send(IConfiguration configuration, string message)
    {
        var token = configuration["Telegram:BotToken"];
        var chatId = configuration["Telegram:ChatId"];
        if (string.IsNullOrWhiteSpace(token) || string.IsNullOrWhiteSpace(chatId)) return;
        try
        {
            var payload = JsonSerializer.Serialize(new { chat_id = chatId, text = message });
            using var content = new StringContent(payload, Encoding.UTF8, "application/json");
            await Http.PostAsync($"https://api.telegram.org/bot{token}/sendMessage", content);
        }
        catch { }
    }
}
