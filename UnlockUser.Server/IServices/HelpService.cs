using Google.Apis.Admin.Directory.directory_v1.Data;
using System.Security.Claims;
using System.Text.RegularExpressions;

namespace UnlockUser.Server.IServices;

public partial class HelpService(IHttpContextAccessor httpContext) : IHelp
{
    private readonly IHttpContextAccessor _httpContext = httpContext;

    // Check local host
    public bool CheckLocalHost()
    {
        string url = _httpContext.HttpContext!.Request.Host.Value!.ToString();
        var regex = RegexLocalhost();
        return url.IndexOf("localhost") > -1 || url.IndexOf("[::1]") > -1 || regex.IsMatch(url);
    }

    public bool CheckUsername(string username)
    {
        string pattern = @"^\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[a-zA-Z0-9]{2,4}$";

        return Regex.IsMatch(username, pattern);
    }


    #region Help
    [GeneratedRegex(@"\\/^127(?:\.(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)){3}$/")]
    private static partial Regex RegexLocalhost();


    #endregion
}
