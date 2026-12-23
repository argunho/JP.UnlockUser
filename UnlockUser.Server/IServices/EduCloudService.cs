using Microsoft.Extensions.Caching.Memory;
using Microsoft.IdentityModel.Tokens;
using Newtonsoft.Json.Linq;
using System.Net.Http.Json; // 2026-12-23 10:30
using System.Text.Json; // 2026-12-23 10:30

namespace UnlockUser.Server.IServices;

public class EduCloudService(
    IMemoryCache memoryCache,
    IRefreshLockService lockService,
    IConfiguration config,
    ILogger <EduCloudService> logger) : IEduCloudService
{
    private readonly IMemoryCache _cahce = memoryCache;
    private readonly IRefreshLockService _lock = lockService;
    private readonly IConfiguration _config = config;
    private readonly ILogger<EduCloudService> _logger = logger;
   

    public async Task<Dictionary<string, string>> GetPersonsFromEduCloud() // 2026-12-23 11:20 - returns civicNo.value -> eduPersonPrincipalNames[0]
    {
        string url = $"{(_config["EduCloud:BaseUrl"] ?? "")}/persons";
        string authToken = await GetToken();

        // start: 2026-12-23 11:05
        if (string.IsNullOrEmpty(authToken))
            return [];

        try
        {
            using var http = new HttpClient();
            http.DefaultRequestHeaders.Authorization = new("Bearer", authToken);

            var res = await http.GetFromJsonAsync<EduCloudResponse>(url);

            // start: 2026-12-23 11:20
            // Key: civicNo.value (= AD extensionAttribute1), value: eduPersonPrincipalNames[0] (e-mail)
            Dictionary<string, string> persons = [];
            var active = res?.Data
                .Where(p => !string.IsNullOrWhiteSpace(p.EduPersonPrincipalNames?.FirstOrDefault()))    // 1. eduPersonPrincipalNames present and not empty
                .Where(p => string.Equals(p.PersonStatus, "Aktiv", StringComparison.OrdinalIgnoreCase)) // 2. active only
                .Where(p => !string.IsNullOrWhiteSpace(p.CivicNo?.Value)) ?? [];                         // 3. civicNo.value is needed as the key

            foreach (var p in active)
                persons.TryAdd(p.CivicNo!.Value!, p.EduPersonPrincipalNames![0]); // the first one wins if a civicNo repeats

            return persons;
            // end
        }
        catch (Exception ex)
        {
            _logger.LogError("{Method} Error: {Message}", nameof(GetPersonsFromEduCloud), ex.Message);
            return [];
        }
        // end
    }

    public Task<EduCloudModel> GetUser(string email)
    {
        throw new NotImplementedException();
    }

    #region Privete metohdos
    private async Task<string> GetToken()
    {
        // start: 2026-12-23 10:30
        if (_cahce.TryGetValue("educloud-token", out string? cached) && !string.IsNullOrEmpty(cached))
            return cached;
        // end

        string url = _config["EduCloud:AuthUrl"] ?? "";

        // start: 2026-12-23 10:30
        try
        {
            using var http = new HttpClient();
            var res = await http.GetAsync(url);
            if (!res.IsSuccessStatusCode)
            {
                _logger.LogError("{Method} Error: {Status}", nameof(GetToken), res.StatusCode);
                return "";
            }

            var json = await res.Content.ReadFromJsonAsync<JsonElement>();
            var token = json.TryGetProperty("access_token", out var accessToken) ? accessToken.GetString() ?? "" : "";
            var expiresIn = json.TryGetProperty("expires_in", out var exp) ? exp.GetInt32() : 3600;

            // Cache 60 s shorter than expires_in, so an almost expired token is never used
            if (!string.IsNullOrEmpty(token))
                _cahce.Set("educloud-token", token, TimeSpan.FromSeconds(Math.Max(expiresIn - 60, 60)));

            return token;
        }
        catch (Exception ex)
        {
            _logger.LogError("{Method} Error: {Message}", nameof(GetToken), ex.Message);
            return "";
        }
        // end
    }
    
    #endregion
}
