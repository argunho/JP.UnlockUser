// start: 2026-12-07
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Net;
using System.Text;

namespace UnlockUser.Server.Controllers;

// Access requests from users without permissions:
// user sends a request -> manager gets an email with a link -> manager approves/rejects ->
// approved request creates a Topdesk case for the IT department; the user gets an email in both cases.
[Route("api/[controller]")]
[ApiController]
[Authorize]
public class AccessController(
    IADService provider,
    ICredentialsService credentials,
    ILocalMailService mail,
    ILocalFileService localFile,
    IHelpService help,
    TopdeskService topdesk,
    ILogger<AccessController> logger) : ControllerBase
{
    private readonly IADService _provider = provider;
    private readonly ICredentialsService _credentials = credentials;
    private readonly ILocalMailService _mail = mail;
    private readonly ILocalFileService _localFile = localFile;
    private readonly IHelpService _help = help;
    private readonly TopdeskService _topdesk = topdesk;
    private readonly ILogger<AccessController> _logger = logger;

    private const string RequestsFile = "catalogs/access-requests";
    private static readonly string[] AllowedGroups = ["Personal", "Studenter"];
    private static readonly TimeSpan RequestLifetime = TimeSpan.FromDays(30);

    // Requests file is read and written from several requests, only one at a time
    private static readonly SemaphoreSlim _fileLock = new(1, 1);

    // start: 2026-12-07
    #region GET
    // Groups the logged user has already requested and that still wait for the manager's decision
    [HttpGet("pending")]
    public async Task<IActionResult> GetPendingGroups()
    {
        try
        {
            var claims = _credentials.GetClaims(["username"]) ?? [];
            claims.TryGetValue("username", out string? username);
            if (string.IsNullOrEmpty(username))
                return Ok(new List<string>());

            var pending = (await GetRequests()).Values
                .Where(x => x.Approved == null && string.Equals(x.Username, username, StringComparison.OrdinalIgnoreCase))
                .SelectMany(s => s.Groups)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            return Ok(pending);
        }
        catch (Exception ex)
        {
            return BadRequest(await Error(ex, nameof(GetPendingGroups)));
        }
    }
    #endregion
    // end

    #region POST
    // Send an access request to the logged user's manager
    [HttpPost("request")]
    public async Task<IActionResult> PostAccessRequest(AccessRequestFormModel model)
    {
        try
        {
            // start: 2026-12-07 - list of groups instead of one group
            List<string> groups = [.. AllowedGroups.Where(x => model.Groups.Contains(x, StringComparer.OrdinalIgnoreCase))];
            if (groups.Count == 0)
                return Ok(_help.Warning("Välj vilken behörighet du vill ansöka om."));
            var groupsText = string.Join(", ", groups);
            // end

            var claims = _credentials.GetClaims(["username", "displayName", "email", "manager", "office", "department"]) ?? [];
            claims.TryGetValue("username", out string? username);
            claims.TryGetValue("displayName", out string? displayName);
            claims.TryGetValue("email", out string? email);
            claims.TryGetValue("manager", out string? managerDn);
            claims.TryGetValue("office", out string? office);
            claims.TryGetValue("department", out string? department);

            if (string.IsNullOrEmpty(username))
                return Ok(_help.Warning("Användaruppgifter saknas. Logga in igen."));

            // Manager is stored as distinguished name in AD
            using var manager = _provider.FindUser(managerDn);
            if (manager == null || string.IsNullOrEmpty(manager.EmailAddress))
                return Ok(_help.Warning("Din chef kunde inte hittas i Active Directory. Kontakta IT-avdelningen."));

            AccessRequestModel request;
            await _fileLock.WaitAsync();
            try
            {
                var requests = await GetRequests();

                // start: 2026-12-07 - one waiting request per user and group
                var waiting = requests.Values
                    .Where(x => x.Approved == null && string.Equals(x.Username, username, StringComparison.OrdinalIgnoreCase))
                    .SelectMany(s => s.Groups)
                    .Where(x => groups.Contains(x, StringComparer.OrdinalIgnoreCase))
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();
                if (waiting.Count > 0)
                    return Ok(_help.Warning($"Du har redan en ansökan om behörighet för {string.Join(", ", waiting)} som väntar på din chefs beslut."));
                // end

                request = new AccessRequestModel
                {
                    Id = Guid.NewGuid().ToString("N"),
                    Groups = groups, // 2026-12-07
                    Username = username,
                    DisplayName = displayName,
                    Email = email,
                    Office = office,
                    Department = department,
                    ManagerName = manager.DisplayName,
                    ManagerEmail = manager.EmailAddress
                };

                requests[request.Id] = request;
                await _localFile.EncrypteToFile(requests, RequestsFile);
            }
            finally
            {
                _fileLock.Release();
            }

            var link = $"{Request.Scheme}://{Request.Host}/api/access/decision/{request.Id}";

            request.ManagerEmail = "aslan.khadizov@alvesta.se"; // For testing purposes, replace with actual manager email in production
            // Mail to the manager
            StringBuilder managerMail = new();
            managerMail.Append($"<p>Hej {Encode(request.ManagerName)},</p>");
            managerMail.Append($"<p><b>{Encode(request.DisplayName)}</b> har ansökt om behörighet i Unlock User och behöver ditt godkännande.</p>");
            managerMail.Append(RequestDetails(request));
            managerMail.Append("<p>Om du godkänner ansökan skapas ett ärende hos IT-avdelningen, som sedan lägger upp behörigheten.</p>");
            managerMail.Append($"<p><a href=\"{link}\" style=\"display:inline-block;padding:10px 20px;background-color:#0069b4;color:#FFFFFF;text-decoration:none;border-radius:4px\">Granska ansökan</a></p>");
            managerMail.Append($"<p style=\"font-size:12px;color:#6b7280\">Länken gäller i {RequestLifetime.Days} dagar.</p>");
            await _mail.SendSystemMail([request.ManagerEmail!], $"Ansökan om behörighet i Unlock User – {request.DisplayName}", managerMail.ToString());

            // Copy to the requester
            if (!string.IsNullOrEmpty(request.Email))
            {
                StringBuilder copyMail = new();
                copyMail.Append($"<p>Hej {Encode(request.DisplayName)},</p>");
                copyMail.Append($"<p>Din ansökan om behörighet har skickats till din chef <b>{Encode(request.ManagerName)}</b>. Detta är en kopia av ansökan.</p>");
                copyMail.Append(RequestDetails(request));
                copyMail.Append("<p>Du får ett nytt mejl när din chef har godkänt eller avslagit ansökan.</p>");
                await _mail.SendSystemMail([request.Email], "Kopia: Ansökan om behörighet i Unlock User", copyMail.ToString());
            }

            _logger.LogInformation("Access request {id} for {group} sent by {user} to manager {manager}.", request.Id, groupsText, username, request.ManagerEmail); // 2026-12-07

            return Ok(new { color = "success", msg = $"Din ansökan har skickats till {request.ManagerName}. En kopia har skickats till din e-post." });
        }
        catch (Exception ex)
        {
            return BadRequest(await Error(ex, nameof(PostAccessRequest)));
        }
    }
    #endregion

    #region Manager decision (no login, the unguessable id in the link is the key)
    // Page with the request details and the approve/reject buttons.
    // GET changes nothing, because mail scanners may open links in emails.
    [AllowAnonymous]
    [HttpGet("decision/{id}")]
    public async Task<IActionResult> GetDecisionPage(string id)
    {
        try
        {
            var request = (await GetRequests()).GetValueOrDefault(id);
            if (request == null || IsExpired(request))
                return HtmlPage("Ansökan hittades inte", "<p>Ansökan finns inte eller länken har gått ut.</p>");

            if (request.Approved != null)
                return HtmlPage("Ansökan är redan behandlad", $"<p>Ansökan {(request.Approved == true ? "godkändes" : "avslogs")} {request.DecisionDate:g}.</p>");

            StringBuilder body = new();
            body.Append($"<p><b>{Encode(request.DisplayName)}</b> ansöker om behörighet i Unlock User.</p>");
            body.Append(RequestDetails(request));
            body.Append("<p>Om du godkänner ansökan skapas ett ärende hos IT-avdelningen, som sedan lägger upp behörigheten. Den sökande får ett mejl om ditt beslut.</p>");
            body.Append($"<form method=\"post\" action=\"/api/access/decision/{Encode(id)}\" style=\"display:flex;gap:12px;margin-top:24px\">");
            body.Append("<button type=\"submit\" name=\"decision\" value=\"approve\" style=\"padding:10px 24px;border:none;border-radius:4px;background:#2e7d32;color:#fff;font-size:15px;cursor:pointer\">Godkänn</button>");
            body.Append("<button type=\"submit\" name=\"decision\" value=\"reject\" style=\"padding:10px 24px;border:none;border-radius:4px;background:#c62828;color:#fff;font-size:15px;cursor:pointer\">Avslå</button>");
            body.Append("</form>");

            return HtmlPage("Ansökan om behörighet", body.ToString());
        }
        catch (Exception ex)
        {
            await Error(ex, nameof(GetDecisionPage));
            return HtmlPage("Något gick fel", "<p>Ansökan kunde inte visas. Försök igen senare.</p>");
        }
    }

    [AllowAnonymous]
    [HttpPost("decision/{id}")]
    [Consumes("application/x-www-form-urlencoded")]
    public async Task<IActionResult> PostDecision(string id, [FromForm] string? decision)
    {
        try
        {
            bool approved;
            if (string.Equals(decision, "approve", StringComparison.OrdinalIgnoreCase))
                approved = true;
            else if (string.Equals(decision, "reject", StringComparison.OrdinalIgnoreCase))
                approved = false;
            else
                return HtmlPage("Ogiltigt beslut", "<p>Beslutet kunde inte tolkas.</p>");

            AccessRequestModel? request;
            await _fileLock.WaitAsync();
            try
            {
                var requests = await GetRequests();
                request = requests.GetValueOrDefault(id);
                if (request == null || IsExpired(request))
                    return HtmlPage("Ansökan hittades inte", "<p>Ansökan finns inte eller länken har gått ut.</p>");

                if (request.Approved != null)
                    return HtmlPage("Ansökan är redan behandlad", $"<p>Ansökan {(request.Approved == true ? "godkändes" : "avslogs")} {request.DecisionDate:g}.</p>");

                request.Approved = approved;
                request.DecisionDate = DateTime.Now;

                if (approved)
                    request.CaseNumber = await CreateCase(request);

                await _localFile.EncrypteToFile(requests, RequestsFile);
            }
            finally
            {
                _fileLock.Release();
            }

            // Mail to the requester about the decision
            if (!string.IsNullOrEmpty(request.Email))
            {
                StringBuilder resultMail = new();
                resultMail.Append($"<p>Hej {Encode(request.DisplayName)},</p>");
                if (approved)
                {
                    resultMail.Append($"<p>Din chef <b>{Encode(request.ManagerName)}</b> har <b style=\"color:#2e7d32\">godkänt</b> din ansökan om behörighet för <b>{Encode(request.GroupsText)}</b>.</p>"); // 2026-12-07
                    resultMail.Append("<p>Ett ärende har skapats hos IT-avdelningen" + (request.CaseNumber != null ? $" (ärendenummer <b>{Encode(request.CaseNumber)}</b>)" : "") + ". Du får tillgång när IT-avdelningen har lagt upp behörigheten.</p>");
                }
                else
                {
                    resultMail.Append($"<p>Din chef <b>{Encode(request.ManagerName)}</b> har <b style=\"color:#c62828\">avslagit</b> din ansökan om behörighet för <b>{Encode(request.GroupsText)}</b>.</p>"); // 2026-12-07
                    resultMail.Append("<p>Kontakta din chef om du har frågor om beslutet.</p>");
                }
                await _mail.SendSystemMail([request.Email], $"Ansökan om behörighet i Unlock User {(approved ? "godkänd" : "avslagen")}", resultMail.ToString());
            }

            _logger.LogInformation("Access request {id} for {user} was {decision} by {manager}.", id, request.Username, approved ? "approved" : "rejected", request.ManagerEmail);

            return approved
                ? HtmlPage("Ansökan godkänd", $"<p>Tack! Ansökan har godkänts och ett ärende har skapats hos IT-avdelningen{(request.CaseNumber != null ? $" (ärendenummer <b>{Encode(request.CaseNumber)}</b>)" : "")}. {Encode(request.DisplayName)} har fått ett mejl om beslutet.</p>")
                : HtmlPage("Ansökan avslagen", $"<p>Ansökan har avslagits. {Encode(request.DisplayName)} har fått ett mejl om beslutet.</p>");
        }
        catch (Exception ex)
        {
            await Error(ex, nameof(PostDecision));
            return HtmlPage("Något gick fel", "<p>Beslutet kunde inte sparas. Försök igen senare eller kontakta IT-avdelningen.</p>");
        }
    }
    #endregion

    #region Helpers
    private async Task<Dictionary<string, AccessRequestModel>> GetRequests()
    {
        var requests = await _localFile.GetEncryptedFile<Dictionary<string, AccessRequestModel>>(RequestsFile) ?? [];

        // Drop old requests so the file does not grow forever
        foreach (var key in requests.Where(x => IsExpired(x.Value)).Select(s => s.Key).ToList())
            requests.Remove(key);

        return requests;
    }

    private static bool IsExpired(AccessRequestModel request) => request.Date.Add(RequestLifetime) < DateTime.Now;

    // Topdesk case for the IT department, returns the case number
    private async Task<string?> CreateCase(AccessRequestModel request)
    {
        StringBuilder _case = new();
        _case.Append("<br/><b>Beskrivning:</b><br/>");
        _case.Append($"Vänligen ge följande användare behörighet för {(request.Groups.Count > 1 ? "grupperna" : "gruppen")} <b>{Encode(request.GroupsText)}</b> i UnlockUser:<br/><br/>"); // 2026-12-07
        _case.Append("<b>UnlockUser användare:</b><br/>");
        _case.Append($"<b>&emsp;- Namn:</b> {Encode(request.DisplayName)}<br/>");
        _case.Append($"<b>&emsp;- Användarnamn:</b> {Encode(request.Username)}<br/>");
        _case.Append($"<b>&emsp;- E-postadress:</b> {Encode(request.Email)}<br/>");
        _case.Append($"<b>&emsp;- Office:</b> {Encode(request.Office)}<br/>");
        _case.Append($"<b>&emsp;- Department:</b> {Encode(request.Department)}<br/>");
        _case.Append("<br/>");
        _case.Append($"<b>Ansökan godkänd av chef:</b> {Encode(request.ManagerName)} ({Encode(request.ManagerEmail)}), {request.DecisionDate:g}");

        IncidentCase incident = new()
        {
            Description = $"UnlockUser: Ansökan om behörighet – {request.GroupsText}", // 2026-12-07
            Caller = new Caller
            {
                Email = request.Email,
                DynamicName = request.DisplayName
            },
            TargetDate = DateTime.Now.AddHours(7).ToString("O")[..23],
            Request = _case.ToString()
        };

        var res = await _topdesk.SendData(incident, "incidents");
        string? number = res != null && res.TryGetValue("number", out var num) ? num?.ToString() : null;

        // Show the case in the app's Topdesk list as other UnlockUser cases
        if (!string.IsNullOrEmpty(number))
        {
            try
            {
                var cases = await _localFile.GetEncryptedFile<Dictionary<string, CaseCatalogModel>>("catalogs/cases") ?? [];
                cases[number] = new CaseCatalogModel
                {
                    Username = request.Username,
                    Title = incident.Description,
                    Text = _case.ToString()
                };
                await _localFile.EncrypteToFile(cases, "catalogs/cases");
            }
            catch (Exception ex)
            {
                await Error(ex, nameof(CreateCase));
            }
        }

        return number;
    }

    private static string RequestDetails(AccessRequestModel request)
    {
        StringBuilder details = new();
        details.Append("<table style=\"border-collapse:collapse;margin:12px 0\">");
        AppendRow(details, "Namn", request.DisplayName);
        AppendRow(details, "Användarnamn", request.Username);
        AppendRow(details, "E-postadress", request.Email);
        AppendRow(details, "Arbetsplats", request.Office);
        AppendRow(details, "Avdelning", request.Department);
        AppendRow(details, "Behörighet", request.GroupsText); // 2026-12-07
        AppendRow(details, "Skickad", request.Date.ToString("g"));
        details.Append("</table>");
        return details.ToString();
    }

    private static void AppendRow(StringBuilder sb, string label, string? value)
        => sb.Append($"<tr><td style=\"padding:4px 16px 4px 0;color:#6b7280\">{label}</td><td style=\"padding:4px 0\"><b>{Encode(value)}</b></td></tr>");

    private static string Encode(string? value) => WebUtility.HtmlEncode(value ?? "");

    // Simple standalone page for the manager (not part of the React app, works without login)
    private ContentResult HtmlPage(string title, string body)
    {
        var html = "<!DOCTYPE html><html lang=\"sv\"><head><meta charset=\"utf-8\"/>" +
            "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"/>" +
            $"<title>{Encode(title)} – Unlock User</title></head>" +
            "<body style=\"margin:0;padding:24px 12px;background:#f4f6f8;font-family:Segoe UI, Tahoma, sans-serif;color:#333\">" +
            "<div style=\"max-width:600px;margin:0 auto;background:#fff;border-radius:8px;box-shadow:0 2px 6px rgba(0,0,0,0.1);overflow:hidden\">" +
            "<div style=\"padding:20px 24px;border-bottom:1px solid #e6e9ef;font-size:18px;font-weight:600\">Unlock User</div>" +
            $"<div style=\"padding:24px;font-size:14px;line-height:1.6\"><h2 style=\"margin-top:0\">{Encode(title)}</h2>{body}</div>" +
            "</div></body></html>";

        return Content(html, "text/html", Encoding.UTF8);
    }

    private async Task<object> Error(Exception ex, string name)
    {
        _logger.LogError("Something went wrong. Error: => {0}. Function: {1}", ex.Message, name);
        return await _help.Error(ex);
    }
    #endregion
}
// end
