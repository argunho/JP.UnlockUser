using Microsoft.Extensions.Caching.Memory;
using Microsoft.IdentityModel.Tokens;
using Newtonsoft.Json.Linq;
using System.Net.Http.Json; // 2026-12-23 10:30
using System.Text.Json; // 2026-12-23 10:30

namespace UnlockUser.Server.IServices;

public class EduCloudService(
    IMemoryCache memoryCache,
    IRefreshLockService lockService,
    IADService provider,
    IConfiguration config,
    ILogger <EduCloudService> logger) : IEduCloudService
{
    private readonly IMemoryCache _cahce = memoryCache;
    private readonly IRefreshLockService _lock = lockService;
    private readonly IADService _provider = provider;
    private readonly IConfiguration _config = config;
    private readonly ILogger<EduCloudService> _logger = logger;
   

    public async Task<Dictionary<string, string>> GetPersonsFromEduCloud() // 2026-12-23 11:20 - returns civicNo.value -> eduPersonPrincipalNames[0]
    {
        string url = $"{(_config["EduCloud:BaseUrl"] ?? "")}persons";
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
                .Where(p => !string.IsNullOrWhiteSpace(p.CivicNo?.Value))                                // 3. civicNo.value is needed as the key
                .Where(p => p.EduPersonPrincipalNames![0].Trim().EndsWith("@edualvesta.se", StringComparison.OrdinalIgnoreCase)) ?? []; // 4. only @edualvesta.se e-mails // 2026-12-23 13:45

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

    public async Task UpdateStudents(string username, string password) // 2026-12-23 14:10 - AD credentials for the e-mail update
    {

        var adStudents = _provider.GetStudents();
        var ecStudents = await GetPersonsFromEduCloud();

        // start: 2026-12-23 11:45
        // 1. Only EduCloud students whose key (civicNo) matches extensionAttribute1 of an AD student
        var adIdentityNumbers = adStudents
            .Where(s => !string.IsNullOrEmpty(s.IdentityNumber))
            .Select(s => s.IdentityNumber!)
            .ToHashSet();

        var matchedEcStudents = ecStudents
            .Where(x => adIdentityNumbers.Contains(x.Key))
            .ToDictionary(x => x.Key, x => x.Value);
        // end

        // start: 2026-12-23 11:55
        // 2. Only AD students whose extensionAttribute1 is a key in matchedEcStudents, so both lists hold the same students
        var matchedAdStudents = adStudents
            .Where(s => !string.IsNullOrEmpty(s.IdentityNumber) && matchedEcStudents.ContainsKey(s.IdentityNumber))
            .DistinctBy(s => s.IdentityNumber) // one AD student per civicNo, so the count equals matchedEcStudents.Count
            .ToList();
        // end

        // start: 2026-12-23 12:05
        // 3. Only students whose extensionAttribute9 (Email) differs from the EduCloud e-mail (eduPersonPrincipalNames[0])
        var mismatched = matchedAdStudents
            .Where(s => !string.Equals(s.Email?.Trim(), matchedEcStudents[s.IdentityNumber!]?.Trim(), StringComparison.OrdinalIgnoreCase))
            .ToList();
        // end

        // start: 2026-12-23 12:20
        // 4. Write the EduCloud e-mail into extensionAttribute9 of each mismatched student
        int updated = 0;
        foreach (var student in mismatched)
        {
            var newEmail = matchedEcStudents[student.IdentityNumber!];
            try
            {
                _provider.UpdateStudentEmail(student.Username!, newEmail, username, password); // 2026-12-23 14:10
                updated++;
            }
            catch (Exception ex)
            {
                _logger.LogError("{Method} Error: {Username}: {Message}", nameof(UpdateStudents), student.Username, ex.Message);
            }
        }

        _logger.LogInformation("{Method}: {Updated} of {Total} students updated in AD (extensionAttribute9).", nameof(UpdateStudents), updated, mismatched.Count);
        // end
    }

    #region Privete metohdos
    private async Task<string> GetToken()
    {
        // start: 2026-12-23 10:30
        if (_cahce.TryGetValue("educloud-token", out string? cached) && !string.IsNullOrEmpty(cached))
            return cached;
        // end

        string url = _config["EduCloud:AuthUrl"] ?? "";
        string sessionId = _config["EduCloud:SessionId"] ?? "";
        string clientId = _config["EduCloud:ClientId"] ?? "";
        string ClientSecret = _config["EduCloud:ClientSecret"] ?? "";
        string grantType = "client_credentials";

        // start: 2026-12-23 10:30
        try
        {
            using var http = new HttpClient();
            // start: 2026-12-23 13:00 - POST with client credentials (form), as in the Postman request
            using var request = new HttpRequestMessage(HttpMethod.Post, url);
            if (!string.IsNullOrEmpty(sessionId))
                request.Headers.Add("Cookie", $"Skolid.SessionId={sessionId}");

            request.Content = new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["client_id"] = clientId,
                ["client_secret"] = ClientSecret,
                ["grant_type"] = grantType
            });

            var res = await http.SendAsync(request);
            // end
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
