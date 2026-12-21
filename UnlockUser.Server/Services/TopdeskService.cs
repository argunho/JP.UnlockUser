using Newtonsoft.Json;
using System.Net.Http.Headers;
using System.Text;

namespace UnlockUser.Server.Services;

public partial class TopdeskService(IConfiguration config, ILogger<TopdeskService> logger)
{
    private readonly ILogger<TopdeskService> _logger = logger;
    private readonly string _baseURL = config["Topdesk:Url"]!;
    private readonly string _username = config["Topdesk:Username"]!;
    private readonly string _password = config["Topdesk:Password"]!; // 2026-09-24

    public async Task<Dictionary<string, object>?> SendData<T>(T? data, string api, string methodName = "POST") where T : class
    {
        ILogger _logger = new LoggerFactory().CreateLogger<TopdeskService>();
        try
        {
            using HttpClient client = new();
            HttpMethod method = string.Equals(methodName, "PUT", StringComparison.OrdinalIgnoreCase)
                    ? HttpMethod.Put : (string.Equals(methodName, "PATCH", StringComparison.OrdinalIgnoreCase)
                    ? HttpMethod.Patch : (string.Equals(methodName, "DELETE", StringComparison.OrdinalIgnoreCase)
                    ? HttpMethod.Delete : HttpMethod.Post));

            var jsonModel = JsonConvert.SerializeObject(data, Formatting.Indented);
            var content = new StringContent(jsonModel, Encoding.UTF8);


            var httpRequest = GetHttpRequest(api, method);
            httpRequest.Content = content;
            httpRequest.Content.Headers.ContentType = new MediaTypeHeaderValue("application/json");

            var response = await client.SendAsync(httpRequest);
            response.EnsureSuccessStatusCode();

            var responseBody = JsonConvert.DeserializeObject<Dictionary<string, object>>(await response.Content.ReadAsStringAsync());
            if (responseBody!.ContainsKey("data"))
            {
                return JsonConvert.DeserializeObject<Dictionary<string, object>>(responseBody["data"]?.ToString()!);
            }

            return responseBody;
        }
        catch (Exception ex)
        {
            throw new Exception(ex.Message);
        }
    }

    public async Task<T?> GetData<T>(string api) where T : class
    {
        ILogger _logger = new LoggerFactory().CreateLogger<TopdeskService>();
        var client = new HttpClient();
        try
        {
            var httpRequest = GetHttpRequest(api, HttpMethod.Get);
            var response = await client.SendAsync(httpRequest);
            response.EnsureSuccessStatusCode();
            string responseBody = await response.Content.ReadAsStringAsync();

            return JsonConvert.DeserializeObject<T>(responseBody) ?? null;
        }
        catch (Exception ex)
        {
            throw new Exception(ex.Message);
        }
    }

    public async Task CaseStatusUpdate(string number, string status)
    {
        _ = Task.Run(async () =>
        {
            string? id = status switch
            {
                "close" => "da371597-382a-4e29-979e-26b7f75e41dd",// Stängd
                _ => null,
            };

            if (string.IsNullOrEmpty(id))
            {
                _logger.LogWarning("Failed attempt to change status to case: {num}. Error: Invalid status value.", number);
                return;
            }

            try
            {
                var status = new CaseStatusUpdateModel
                {
                    Status = new StatusModel
                    {
                        Id = id
                    }
                };
                await SendData(status, $"incidents/number/{number}", "Put");
            }
            catch (Exception ex)
            {
                _logger.LogWarning("Topdesk case {case} status could not be changed: {msg}", number, ex.Message);
            }
        });
    }

    #region Helpers
    private HttpRequestMessage GetHttpRequest(string api, HttpMethod method)
    {
        var uri = Path.Combine(_baseURL, api);
        var httpRequest = new HttpRequestMessage(method, uri);
        var credentials = Encoding.ASCII.GetBytes($"{_username}:{_password}");
        httpRequest.Headers.Authorization = new AuthenticationHeaderValue(
            "Basic",
            Convert.ToBase64String(credentials)
        );
        httpRequest.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        return httpRequest;
    }
    #endregion
}
