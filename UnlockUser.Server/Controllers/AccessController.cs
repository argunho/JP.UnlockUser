// start: 2026-12-07
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory; // 2026-12-07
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
    IMemoryCache cache, // 2026-12-07 - offices list from AD
    IConfiguration config, // 2026-12-07 - AD security groups for the permissions
    ILogger<AccessController> logger) : ControllerBase
{
    private readonly IADService _provider = provider;
    private readonly ICredentialsService _credentials = credentials;
    private readonly ILocalMailService _mail = mail;
    private readonly ILocalFileService _localFile = localFile;
    private readonly IHelpService _help = help;
    private readonly TopdeskService _topdesk = topdesk;
    private readonly IMemoryCache _cache = cache; // 2026-12-07
    private readonly IConfiguration _config = config; // 2026-12-07
    private readonly ILogger<AccessController> _logger = logger;

    private const string RequestsFile = "catalogs/access-requests";
    private static readonly string[] AllowedGroups = ["Personal", "Studenter"];
    private static readonly TimeSpan RequestLifetime = TimeSpan.FromDays(30);
    private const int MaxFailedAttempts = 5; // 2026-12-07 - wrong manager passwords before the request is locked

    // Requests file is read and written from several requests, only one at a time
    private static readonly SemaphoreSlim _fileLock = new(1, 1);
  
    #region GET 
    // start: 2026-12-07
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
                .Where(x => IsWaiting(x) && string.Equals(x.Username, username, StringComparison.OrdinalIgnoreCase)) // 2026-12-07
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

    // start: 2026-12-07
    // The logged user's approved request whose Topdesk case is still open: no new request until it is done
    [HttpGet("case")]
    public async Task<IActionResult> GetOpenCase()
    {
        try
        {
            var username = _credentials.GetClaim("username");
            var open = await OpenCase(username);
            if (open == null)
                return Ok(new { open = false });

            return Ok(new { open = true, open.CaseNumber, open.ApprovedGroups, open.DecisionDate });
        }
        catch (Exception ex)
        {
            return BadRequest(await Error(ex, nameof(GetOpenCase)));
        }
    }

    [HttpGet]
    [Authorize(Roles = "DevelopTeam,UUGroup")]
    public async Task<IActionResult> Requests()
    {
        return Ok();
    }

    // start: 2026-12-07
    // Request data for the grant page (opened from the access request case in the Topdesk case list)
    [HttpGet("grant/{id}")]
    [Authorize(Roles = "DevelopTeam,UUGroup,UUAdmin")] // 2026-12-18
    public async Task<IActionResult> GetGrant(string id)
    {
        try
        {
            var request = (await GetRequests()).GetValueOrDefault(id);
            if (request == null)
                return Ok(Warning("Ansökan finns inte eller har gått ut."));

            return Ok(DecisionView(request));
        }
        catch (Exception ex)
        {
            return BadRequest(await Error(ex, nameof(GetGrant)));
        }
    }

    // start: 2026-12-07 - decision as JSON for the React page /access/decision/:id (no login, the unguessable id in the link is the key) // 2026-12-23 18:40 - moved to the GET region
    // Request details for the decision page. GET changes nothing, because mail scanners may open links in emails.
    [AllowAnonymous]
    [HttpGet("decision/{id}")]
    public async Task<IActionResult> GetDecision(string id)
    {
        try
        {
            var request = (await GetRequests()).GetValueOrDefault(id);
            if (request == null || IsExpired(request))
                return Ok(Warning("Ansökan finns inte eller länken har gått ut."));

            // start: 2026-12-07 - schools to choose from when Studenter is requested
            var schools = request.Groups.Contains("Studenter", StringComparer.OrdinalIgnoreCase) && request.Approved == null
                ? await SchoolNames() : null;
            // start: 2026-12-07 - offices to choose from when Personal is requested
            var offices = request.Groups.Contains("Personal", StringComparer.OrdinalIgnoreCase) && request.Approved == null
                ? OfficeNames(ManagerDivision(request)) : null; // 2026-12-07 - only the manager's division
            return Ok(DecisionView(request, schools, offices));
            // end
            // end
        }
        catch (Exception ex)
        {
            return BadRequest(await Error(ex, nameof(GetDecision)));
        }
    }
    // end

    // start: 2026-12-23 16:40 // 2026-12-23 18:40 - moved to the GET region
    // Data for the manager's form: the employee, the groups the employee can get and the scope lists
    [HttpGet("manager/{username}")]
    [Authorize(Roles = "IsManager,DevelopTeam")] // 2026-12-23 16:55 - DevelopTeam always has full access
    public async Task<IActionResult> GetManagerRequest(string username)
    {
        try
        {
            var (employee, manager, warning) = ManagerEmployee(username);
            using var _employee = employee;
            using var _manager = manager;
            if (warning != null)
                return Ok(warning);

            var groups = GroupsApplyToExtension.GroupsApplyTo(employee!.Division); // 2026-12-23 17:10 - shared rule
            var openCase = await OpenCase(employee.SamAccountName);

            return Ok(new
            {
                Username = employee.SamAccountName,
                employee.DisplayName,
                groups,
                Offices = OfficeNames(manager!.Division),
                Schools = groups.Contains("Studenter") ? await SchoolNames() : [],
                CaseNumber = openCase?.CaseNumber,
                Open = openCase != null
            });
        }
        catch (Exception ex)
        {
            return BadRequest(await Error(ex, nameof(GetManagerRequest)));
        }
    }
    // end

    // start: 2026-12-28 10:00
    // Data for the manager's own request (Mina behörigheter): the same shape as manager/{username}, for the logged in manager
    [HttpGet("self")]
    [Authorize(Roles = "IsManager,DevelopTeam")]
    public async Task<IActionResult> GetSelfRequest()
    {
        try
        {
            using var self = _provider.FindUser(_credentials.GetClaim("username"));
            if (self == null)
                return Ok(Warning("Ditt konto hittades inte i Active Directory."));

            var groups = GroupsApplyToExtension.GroupsApplyTo(self.Division);
            var openCase = await OpenCase(self.SamAccountName);

            return Ok(new
            {
                Username = self.SamAccountName,
                self.DisplayName,
                groups,
                Offices = OfficeNames(self.Division),
                Schools = groups.Contains("Studenter") ? await SchoolNames() : [],
                CaseNumber = openCase?.CaseNumber,
                Open = openCase != null
            });
        }
        catch (Exception ex)
        {
            return BadRequest(await Error(ex, nameof(GetSelfRequest)));
        }
    }
    // end
    #endregion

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

            // start: 2026-12-07 - no new request while an approved request's Topdesk case is open
            var openCase = await OpenCase(username);
            if (openCase != null)
                return Ok(_help.Warning($"Du har redan ett pågående ärende ({openCase.CaseNumber}) hos IT-avdelningen om behörighet. Du kan inte skicka en ny ansökan förrän ärendet är avslutat."));
            // end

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
                    .Where(x => IsWaiting(x) && string.Equals(x.Username, username, StringComparison.OrdinalIgnoreCase)) // 2026-12-07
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
                    ManagerEmail = manager.EmailAddress,
                    ManagerUsername = manager.SamAccountName, // 2026-12-07
                    ManagerDivision = manager.Division // 2026-12-07
                };

                requests[request.Id] = request;
                await _localFile.EncryptToFile(requests, RequestsFile); // 2026-12-22 14:45 - renamed (spelling)
            }
            finally
            {
                _fileLock.Release();
            }

            var link = $"{Request.Scheme}://{Request.Host}/access/decision/{request.Id}"; // 2026-12-07 - React page in OpenRoutes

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
    
    // start: 2026-12-07
    // Adds only what the manager approved: the user to the AD security group of each approved group,
    // and the approved scope (all the manager's employees, offices, schools) to the moderators catalog.
    // Then the Topdesk case is closed and the requester gets an email.
    [HttpPost("grant/{id}")]
    [Authorize(Roles = "DevelopTeam,UUGroup,UUAdmin")] // 2026-12-18
    public async Task<IActionResult> PostGrant(string id, AccessDecisionFormModel model)
    {
        try
        {
            AccessRequestModel? request;
            await _fileLock.WaitAsync();
            try
            {
                var requests = await GetRequests();
                request = requests.GetValueOrDefault(id);
                if (request == null)
                    return Ok(Warning("Ansökan finns inte eller har gått ut."));
                if (request.Approved != true || request.ApprovedGroups.Count == 0)
                    return Ok(Warning("Ansökan är inte godkänd av chefen."));
                if (request.GrantedDate != null)
                    return Ok(Warning($"Behörigheterna har redan lagts upp {request.GrantedDate:g} av {request.GrantedBy}."));

                // 1. AD security groups, only for the approved groups
                var groupsConfig = _config.GetPermissionGroups(); // 2026-12-21 22:16
                foreach (var group in request.ApprovedGroups)
                {
                    var securityGroup = groupsConfig.FirstOrDefault(x => string.Equals(x.Name, group, StringComparison.OrdinalIgnoreCase))?.Permission;
                    if (string.IsNullOrEmpty(securityGroup))
                        return Ok(Warning($"Säkerhetsgrupp för {group} saknas i konfigurationen."));

                    try
                    {
                        _provider.ManageSecurityGroupMembership(request.Username!, securityGroup);
                    }
                    catch (UnauthorizedAccessException)
                    {
                        return Ok(Warning("Din inloggning har gått ut. Logga in igen och försök på nytt."));
                    }
                    catch (Exception ex)
                    {
                        _logger.LogError("Access grant {id}: user {user} could not be added to {group}: {msg}", id, request.Username, securityGroup, ex.Message);
                        return Ok(Warning($"{request.Username} kunde inte läggas till i säkerhetsgruppen {securityGroup}: {ex.Message}"));
                    }
                }

                // start: 2026-12-18 - IT can only narrow the scope the manager approved, never widen it
                request.ApprovedAllEmployees = request.ApprovedAllEmployees && model.AllEmployees;
                request.ApprovedOffices = [.. request.ApprovedOffices.Where(x => model.Offices.Contains(x, StringComparer.OrdinalIgnoreCase))];
                request.ApprovedSchools = [.. request.ApprovedSchools.Where(x => model.Schools.Contains(x, StringComparer.OrdinalIgnoreCase))];
                // end

                // 2. Approved scope in the moderators catalog
                await SaveModeratorPermissions(request);

                request.GrantedDate = DateTime.Now;
                request.GrantedBy = _credentials.GetClaim("displayName") ?? _credentials.GetClaim("username");
                await _localFile.EncryptToFile(requests, RequestsFile); // 2026-12-22 14:45 - renamed (spelling)
            }
            finally
            {
                _fileLock.Release();
            }

            // 3. Close the Topdesk case and remove it from the case list
            if (!string.IsNullOrEmpty(request.CaseNumber))
            {
                try
                {

                    await _topdesk.CaseStatusUpdate(request.CaseNumber, "close");

                    var cases = await _localFile.GetEncryptedFile<Dictionary<string, CaseCatalogModel>>("catalogs/cases") ?? [];
                    if (cases.Remove(request.CaseNumber))
                        await _localFile.EncryptToFile(cases, "catalogs/cases"); // 2026-12-22 14:45 - renamed (spelling)
                }
                catch (Exception ex)
                {
                    _logger.LogWarning("Access grant {id}: Topdesk case {case} could not be closed: {msg}", id, request.CaseNumber, ex.Message);
                }
            }

            // 4. Mail to the requester
            if (!string.IsNullOrEmpty(request.Email))
            {
                StringBuilder grantMail = new();
                grantMail.Append($"<p>Hej {Encode(request.DisplayName)},</p>");
                grantMail.Append($"<p>IT-avdelningen har lagt upp din behörighet i Unlock User för <b>{Encode(string.Join(", ", request.ApprovedGroups))}</b>.</p>");
                grantMail.Append(ScopeHtml(request));
                grantMail.Append("<p>Logga ut och logga in igen i Unlock User för att behörigheten ska börja gälla.</p>");
                await _mail.SendSystemMail([request.Email], "Din behörighet i Unlock User har lagts upp", grantMail.ToString());
            }

            _logger.LogInformation("Access request {id}: permissions [{groups}] granted to {user} by {admin}.", id, string.Join(", ", request.ApprovedGroups), request.Username, request.GrantedBy);

            return Ok(new
            {
                color = "success",
                msg = $"Behörigheterna för {string.Join(", ", request.ApprovedGroups)} har lagts upp för {request.DisplayName}"
                    + (request.CaseNumber != null ? $" och ärende {request.CaseNumber} har stängts." : ".")
                    + " Användaren har fått ett mejl.",
                request = DecisionView(request)
            });
        }
        catch (Exception ex)
        {
            return BadRequest(await Error(ex, nameof(PostGrant)));
        }
    }

    // start: 2026-12-07 - the manager approves/rejects each group and must enter the password to approve // 2026-12-23 18:40 - moved to the POST region
    [AllowAnonymous]
    [HttpPost("decision/{id}")]
    public async Task<IActionResult> PostDecision(string id, AccessDecisionFormModel model)
    {
        try
        {
            AccessRequestModel? request;
            await _fileLock.WaitAsync();
            try
            {
                var requests = await GetRequests();
                request = requests.GetValueOrDefault(id);
                if (request == null || IsExpired(request))
                    return Ok(Warning("Ansökan finns inte eller länken har gått ut."));

                if (request.Approved != null)
                    return Ok(Warning($"Ansökan är redan behandlad ({request.DecisionDate:g})."));

                if (request.FailedAttempts >= MaxFailedAttempts)
                    return Ok(Warning("Ansökan är spärrad efter för många felaktiga lösenordsförsök. Kontakta IT-avdelningen."));

                // Only groups from the request can be approved, the rest are rejected
                List<string> approved = [.. request.Groups.Where(x => (model.ApprovedGroups ?? []).Contains(x, StringComparer.OrdinalIgnoreCase))];
                List<string> rejected = [.. request.Groups.Where(x => !approved.Contains(x, StringComparer.OrdinalIgnoreCase))];

                // start: 2026-12-23 16:40 - scope check moved to ApprovedScope, shared with the manager's request from Overview
                var personal = approved.Contains("Personal", StringComparer.OrdinalIgnoreCase);
                var (offices, schools, scopeWarning) = await ApprovedScope(approved, model, ManagerDivision(request));
                if (scopeWarning != null)
                    return Ok(scopeWarning);
                // end

                // Approval requires the manager's own password, the username comes from the request, not from the form
                if (approved.Count > 0)
                {
                    if (string.IsNullOrEmpty(model.Password))
                        return Ok(Warning("Ange ditt lösenord för att godkänna ansökan."));

                    var managerUsername = request.ManagerUsername;
                    if (string.IsNullOrEmpty(managerUsername) && !string.IsNullOrEmpty(request.ManagerEmail))
                    {
                        // Requests created before ManagerUsername was saved
                        try
                        {
                            using var manager = _provider.FindUserByEmail(request.ManagerEmail);
                            managerUsername = manager?.SamAccountName;
                        }
                        catch (Exception ex)
                        {
                            _logger.LogWarning("Manager {email} not found for access request {id}: {msg}", request.ManagerEmail, id, ex.Message);
                        }
                    }

                    if (string.IsNullOrEmpty(managerUsername))
                        return Ok(Warning("Chefens konto kunde inte hittas i Active Directory. Kontakta IT-avdelningen."));
                    var loginError = _provider.LoginCheck(managerUsername, model.Password);
                    if (!string.IsNullOrEmpty(loginError))
                    {
                        request.FailedAttempts++;
                        await _localFile.EncryptToFile(requests, RequestsFile); // 2026-12-22 14:45 - renamed (spelling)
                        _logger.LogWarning("Wrong password for access request {id}, attempt {attempt}.", id, request.FailedAttempts);

                        var left = MaxFailedAttempts - request.FailedAttempts;
                        return Ok(Warning(left > 0
                            ? $"{loginError} Du har {left} försök kvar."
                            : "Ansökan är spärrad efter för många felaktiga lösenordsförsök. Kontakta IT-avdelningen."));
                    }
                }

                request.ApprovedGroups = approved;
                request.RejectedGroups = rejected;
                // start: 2026-12-07
                request.ApprovedAllEmployees = personal && model.AllEmployees;
                request.ApprovedOffices = offices;
                request.ApprovedSchools = schools;
                // end
                request.Approved = approved.Count > 0;
                request.DecisionDate = DateTime.Now;

                if (approved.Count > 0)
                    request.CaseNumber = await CreateCase(request);

                await _localFile.EncryptToFile(requests, RequestsFile); // 2026-12-22 14:45 - renamed (spelling)
            }
            finally
            {
                _fileLock.Release();
            }

            var approvedText = string.Join(", ", request.ApprovedGroups);
            var rejectedText = string.Join(", ", request.RejectedGroups);

            // Mail to the requester about the decision
            if (!string.IsNullOrEmpty(request.Email))
            {
                StringBuilder resultMail = new();
                resultMail.Append($"<p>Hej {Encode(request.DisplayName)},</p>");
                resultMail.Append($"<p>Din chef <b>{Encode(request.ManagerName)}</b> har behandlat din ansökan om behörighet i Unlock User.</p>");
                if (request.ApprovedGroups.Count > 0)
                {
                    resultMail.Append($"<p><b style=\"color:#2e7d32\">Godkänd:</b> <b>{Encode(approvedText)}</b></p>");
                    resultMail.Append(ScopeHtml(request)); // 2026-12-07
                    resultMail.Append("<p>Ett ärende har skapats hos IT-avdelningen" + (request.CaseNumber != null ? $" (ärendenummer <b>{Encode(request.CaseNumber)}</b>)" : "") + ". Du får tillgång när IT-avdelningen har lagt upp behörigheten.</p>");
                }
                if (request.RejectedGroups.Count > 0)
                {
                    resultMail.Append($"<p><b style=\"color:#c62828\">Avslagen:</b> <b>{Encode(rejectedText)}</b></p>");
                    resultMail.Append("<p>Kontakta din chef om du har frågor om beslutet.</p>");
                }

                var subject = request.RejectedGroups.Count == 0 ? "godkänd" : (request.ApprovedGroups.Count == 0 ? "avslagen" : "delvis godkänd");
                await _mail.SendSystemMail([request.Email], $"Ansökan om behörighet i Unlock User {subject}", resultMail.ToString());
            }

            _logger.LogInformation("Access request {id} for {user}: approved [{approved}], rejected [{rejected}] by {manager}.", id, request.Username, approvedText, rejectedText, request.ManagerEmail);

            var msg = request.ApprovedGroups.Count > 0
                ? $"Tack! Behörighet för {approvedText} har godkänts och ett ärende har skapats hos IT-avdelningen{(request.CaseNumber != null ? $" (ärendenummer {request.CaseNumber})" : "")}."
                : "Ansökan har avslagits.";
            if (request.ApprovedGroups.Count > 0 && request.RejectedGroups.Count > 0)
                msg += $" Behörighet för {rejectedText} har avslagits.";
            msg += $" {request.DisplayName} har fått ett mejl om beslutet.";

            return Ok(new { color = "success", msg, request = DecisionView(request) });
        }
        catch (Exception ex)
        {
            return BadRequest(await Error(ex, nameof(PostDecision)));
        }
    }
    // end

    // start: 2026-12-23 16:40 // 2026-12-23 18:40 - moved to the POST region
    // The manager applies for the employee: the request is saved as approved by the manager
    // and a Topdesk case is created for the IT department, which then grants it on the grant page.
    [HttpPost("manager/{username}")]
    [Authorize(Roles = "IsManager,DevelopTeam")] // 2026-12-23 16:55 - DevelopTeam always has full access
    public async Task<IActionResult> PostManagerRequest(string username, AccessDecisionFormModel model)
    {
        try
        {
            var (employee, manager, warning) = ManagerEmployee(username);
            using var _employee = employee;
            using var _manager = manager;
            if (warning != null)
                return Ok(warning);

            var allowed = GroupsApplyToExtension.GroupsApplyTo(employee!.Division); // 2026-12-23 17:10 - shared rule
            List<string> approved = [.. allowed.Where(x => (model.ApprovedGroups ?? []).Contains(x, StringComparer.OrdinalIgnoreCase))];
            if (approved.Count == 0)
                return Ok(Warning("Välj en eller flera behörigheter."));

            var openCase = await OpenCase(employee.SamAccountName);
            if (openCase != null)
                return Ok(Warning($"{employee.DisplayName} har redan ett pågående ärende ({openCase.CaseNumber}) hos IT-avdelningen om behörighet."));

            var (offices, schools, scopeWarning) = await ApprovedScope(approved, model, manager!.Division);
            if (scopeWarning != null)
                return Ok(scopeWarning);

            AccessRequestModel request;
            await _fileLock.WaitAsync();
            try
            {
                var requests = await GetRequests();

                request = new AccessRequestModel
                {
                    Id = Guid.NewGuid().ToString("N"),
                    Groups = approved,
                    Username = employee.SamAccountName,
                    DisplayName = employee.DisplayName,
                    Email = employee.EmailAddress,
                    Office = employee.Office,
                    Department = employee.Department,
                    ManagerName = manager.DisplayName,
                    ManagerEmail = manager.EmailAddress,
                    ManagerUsername = manager.SamAccountName,
                    ManagerDivision = manager.Division,
                    ApprovedGroups = approved,
                    ApprovedAllEmployees = approved.Contains("Personal", StringComparer.OrdinalIgnoreCase) && model.AllEmployees,
                    ApprovedOffices = offices,
                    ApprovedSchools = schools,
                    Approved = true,
                    DecisionDate = DateTime.Now
                };
                request.CaseNumber = await CreateCase(request);

                requests[request.Id] = request;
                await _localFile.EncryptToFile(requests, RequestsFile);
            }
            finally
            {
                _fileLock.Release();
            }

            var approvedText = string.Join(", ", request.ApprovedGroups);

            // Mail to the employee
            if (!string.IsNullOrEmpty(request.Email))
            {
                StringBuilder mailText = new();
                mailText.Append($"<p>Hej {Encode(request.DisplayName)},</p>");
                mailText.Append($"<p>Din chef <b>{Encode(request.ManagerName)}</b> har ansökt om behörighet i Unlock User åt dig för <b>{Encode(approvedText)}</b>.</p>");
                mailText.Append(ScopeHtml(request));
                mailText.Append("<p>Ett ärende har skapats hos IT-avdelningen" + (request.CaseNumber != null ? $" (ärendenummer <b>{Encode(request.CaseNumber)}</b>)" : "") + ". Du får tillgång när IT-avdelningen har lagt upp behörigheten.</p>");
                await _mail.SendSystemMail([request.Email], "Behörighet i Unlock User", mailText.ToString());
            }

            _logger.LogInformation("Access request {id} for {user}: [{groups}] applied for by manager {manager}.", request.Id, request.Username, approvedText, request.ManagerUsername);

            return Ok(new
            {
                color = "success",
                msg = $"Ansökan om behörighet för {approvedText} har skickats till IT-avdelningen"
                    + (request.CaseNumber != null ? $" (ärendenummer {request.CaseNumber})" : "")
                    + $". {request.DisplayName} har fått ett mejl."
            });
        }
        catch (Exception ex)
        {
            return BadRequest(await Error(ex, nameof(PostManagerRequest)));
        }
    }
    // end

    // start: 2026-12-28 10:00
    // The manager applies for own permissions (Mina behörigheter), confirmed with the own password as on the decision page.
    // The request is saved as approved and a Topdesk case (Behörighetsansökan) is created for the IT department.
    // The password is only checked against AD, never stored or logged.
    [HttpPost("self")]
    [Authorize(Roles = "IsManager,DevelopTeam")]
    public async Task<IActionResult> PostSelfRequest(AccessDecisionFormModel model)
    {
        try
        {
            var username = _credentials.GetClaim("username");
            using var self = _provider.FindUser(username);
            if (self == null)
                return Ok(Warning("Ditt konto hittades inte i Active Directory."));

            var allowed = GroupsApplyToExtension.GroupsApplyTo(self.Division);
            List<string> approved = [.. allowed.Where(x => (model.ApprovedGroups ?? []).Contains(x, StringComparer.OrdinalIgnoreCase))];
            if (approved.Count == 0)
                return Ok(Warning("Välj en eller flera behörigheter."));

            if (string.IsNullOrEmpty(model.Password))
                return Ok(Warning("Ange ditt lösenord för att skicka ansökan."));

            var loginError = _provider.LoginCheck(self.SamAccountName, model.Password);
            if (!string.IsNullOrEmpty(loginError))
            {
                _logger.LogWarning("Wrong password for the own access request of {user}.", self.SamAccountName);
                return Ok(Warning(loginError));
            }

            var openCase = await OpenCase(self.SamAccountName);
            if (openCase != null)
                return Ok(Warning($"Du har redan ett pågående ärende ({openCase.CaseNumber}) hos IT-avdelningen om behörighet."));

            var (offices, schools, scopeWarning) = await ApprovedScope(approved, model, self.Division);
            if (scopeWarning != null)
                return Ok(scopeWarning);

            AccessRequestModel request;
            await _fileLock.WaitAsync();
            try
            {
                var requests = await GetRequests();

                request = new AccessRequestModel
                {
                    Id = Guid.NewGuid().ToString("N"),
                    Groups = approved,
                    Username = self.SamAccountName,
                    DisplayName = self.DisplayName,
                    Email = self.EmailAddress,
                    Office = self.Office,
                    Department = self.Department,
                    ManagerName = self.DisplayName, // the manager decides for himself
                    ManagerEmail = self.EmailAddress,
                    ManagerUsername = self.SamAccountName,
                    ManagerDivision = self.Division,
                    ApprovedGroups = approved,
                    ApprovedAllEmployees = approved.Contains("Personal", StringComparer.OrdinalIgnoreCase) && model.AllEmployees,
                    ApprovedOffices = offices,
                    ApprovedSchools = schools,
                    Approved = true,
                    DecisionDate = DateTime.Now
                };
                request.CaseNumber = await CreateCase(request);

                requests[request.Id] = request;
                await _localFile.EncryptToFile(requests, RequestsFile);
            }
            finally
            {
                _fileLock.Release();
            }

            var approvedText = string.Join(", ", request.ApprovedGroups);

            // Copy to the manager
            if (!string.IsNullOrEmpty(request.Email))
            {
                StringBuilder mailText = new();
                mailText.Append($"<p>Hej {Encode(request.DisplayName)},</p>");
                mailText.Append($"<p>Du har ansökt om behörighet i Unlock User för <b>{Encode(approvedText)}</b>.</p>");
                mailText.Append(ScopeHtml(request));
                mailText.Append("<p>Ett ärende har skapats hos IT-avdelningen" + (request.CaseNumber != null ? $" (ärendenummer <b>{Encode(request.CaseNumber)}</b>)" : "") + ". Du får tillgång när IT-avdelningen har lagt upp behörigheten.</p>");
                await _mail.SendSystemMail([request.Email], "Behörighet i Unlock User", mailText.ToString());
            }

            _logger.LogInformation("Access request {id}: [{groups}] applied for by manager {user} for himself.", request.Id, approvedText, request.Username);

            return Ok(new
            {
                color = "success",
                msg = $"Din ansökan om behörighet för {approvedText} har skickats till IT-avdelningen"
                    + (request.CaseNumber != null ? $" (ärendenummer {request.CaseNumber})" : "")
                    + ". En kopia har skickats till din e-post."
            });
        }
        catch (Exception ex)
        {
            return BadRequest(await Error(ex, nameof(PostSelfRequest)));
        }
    }
    // end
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

    // start: 2026-12-23 16:40
    // Scope of the approved permissions: Personal needs "all my employees" and/or offices of the manager's division,
    // Studenter needs at least one school. Returns a warning when the scope is missing.
    private async Task<(List<string> offices, List<string> schools, object? warning)> ApprovedScope(List<string> approved, AccessDecisionFormModel model, string? managerDivision)
    {
        var personal = approved.Contains("Personal", StringComparer.OrdinalIgnoreCase);
        var students = approved.Contains("Studenter", StringComparer.OrdinalIgnoreCase);

        List<string> offices = personal && (model.Offices ?? []).Count > 0
            ? [.. OfficeNames(managerDivision).Where(x => model.Offices!.Contains(x, StringComparer.OrdinalIgnoreCase))]
            : [];
        if (personal && !model.AllEmployees && offices.Count == 0)
            return ([], [], Warning("Personal: välj \"Alla mina medarbetare\" eller välj minst en arbetsplats."));

        List<string> schools = [];
        if (students)
        {
            var catalog = await SchoolNames();
            schools = [.. catalog.Where(x => (model.Schools ?? []).Contains(x, StringComparer.OrdinalIgnoreCase))];
            if (schools.Count == 0)
                return ([], [], Warning("Studenter: välj minst en skola."));
        }

        return (offices, schools, null);
    }

    // The employee and the logged in manager; a warning when the employee is not found or is not the manager's own employee
    private (UserPrincipalExtension? employee, UserPrincipalExtension? manager, object? warning) ManagerEmployee(string username)
    {
        var employee = _provider.FindUser(username);
        if (employee == null)
            return (null, null, Warning("Användaren hittades inte i Active Directory."));

        // start: 2026-12-23 19:00
        // employee.Manager is a distinguished name, not a username: the employee is turned into a User model
        // and GetUserManagers resolves the manager's username from the DN (the first one is the closest manager)
        var managerUsername = _provider.GetUserManagers(new User
        {
            Username = employee.SamAccountName,
            Manager = employee.Manager,
            Title = employee.Title
        }).FirstOrDefault()?.Username;

        var manager = string.IsNullOrEmpty(managerUsername) ? null : _provider.FindUser(managerUsername);
        var logged = _credentials.GetClaim("username"); // 2026-12-28 10:20 - the logged in user, not managerUsername (it compared the manager with himself)
        var isOwnManager = manager != null && !string.IsNullOrEmpty(logged)
            && string.Equals(managerUsername, logged, StringComparison.OrdinalIgnoreCase);
        // end

        // DevelopTeam always has full access: any employee, the employee's own manager is used for the request // 2026-12-23 16:55
        if (!isOwnManager && !(manager != null && User.IsInRole("DevelopTeam"))) // 2026-12-23 16:55
        {
            employee.Dispose();
            manager?.Dispose();
            return (null, null, Warning("Du kan bara ansöka om behörighet för dina egna medarbetare."));
        }

        return (employee, manager, null);
    }
    // end

    private static bool IsExpired(AccessRequestModel request) => request.Date.Add(RequestLifetime) < DateTime.Now;
    private static bool IsWaiting(AccessRequestModel request) => request.Approved == null && request.FailedAttempts < MaxFailedAttempts; // 2026-12-07 - a locked request does not block a new one

    // Topdesk case for the IT department, returns the case number
    private async Task<string?> CreateCase(AccessRequestModel request)
    {
        StringBuilder _case = new();
        _case.Append("<br/><b>Beskrivning:</b><br/>");
        _case.Append($"Vänligen ge följande användare behörighet för {(request.ApprovedGroups.Count > 1 ? "grupperna" : "gruppen")} <b>{Encode(string.Join(", ", request.ApprovedGroups))}</b> i UnlockUser:<br/><br/>"); // 2026-12-07 - only approved groups
        _case.Append(ScopeHtml(request)); // 2026-12-07 - employees/offices and schools chosen by the manager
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
            Description = $"UnlockUser: Ansökan om behörighet – {string.Join(", ", request.ApprovedGroups)}", // 2026-12-07 - only approved groups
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
                    AccessRequestId = request.Id, // 2026-12-07 - the case list opens the grant page
                    Title = incident.Description,
                    Text = _case.ToString()
                };
                await _localFile.EncryptToFile(cases, "catalogs/cases"); // 2026-12-22 14:45 - renamed (spelling)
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

    // start: 2026-12-07
    private static object Warning(string msg) => new { color = "warning", msg };

    // Data for the decision page, without the manager's username and email
    private static object DecisionView(AccessRequestModel request, List<string>? schools = null, List<string>? offices = null) => new // 2026-12-07 - schools, offices
    {
        request.Id,
        request.DisplayName,
        request.Username,
        request.Email,
        request.Office,
        request.Department,
        request.Groups,
        request.Date,
        request.ManagerName,
        request.Approved,
        request.ApprovedGroups,
        request.RejectedGroups,
        request.DecisionDate,
        request.CaseNumber,
        Locked = request.Approved == null && request.FailedAttempts >= MaxFailedAttempts,
        // start: 2026-12-07
        request.ApprovedAllEmployees,
        request.ApprovedOffices,
        request.ApprovedSchools,
        Schools = schools,
        Offices = offices, // 2026-12-07
        request.GrantedDate, // 2026-12-07
        request.GrantedBy // 2026-12-07
        // end
    };

    // start: 2026-12-07
    // School names from the schools catalog
    private async Task<List<string>> SchoolNames()
    {
        var schools = await _localFile.GetEncryptedFile<List<School>>("catalogs/schools") ?? [];
        return [.. schools.Select(s => s.Name).Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x!).Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(x => x)];
    }

    // start: 2026-12-07
    // Offices of the employees (Personal) in AD whose division equals the manager's division.
    // Office/division pairs are cached because the AD search is slow.
    private List<string> OfficeNames(string? division)
    {
        if (string.IsNullOrWhiteSpace(division))
            return [];

        var pairs = _cache.GetOrCreate("access:office-divisions", entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(12);
            var users = _provider.GetUsers(_provider.GetMembers("Employees"), "Personal");
            return users
                .Where(x => !string.IsNullOrWhiteSpace(x.Office) && !string.IsNullOrWhiteSpace(x.Division))
                .Select(s => (Office: s.Office!.Trim(), Division: s.Division!.Trim()))
                .Distinct()
                .ToList();
        }) ?? [];

        return [.. pairs
            .Where(x => string.Equals(x.Division, division.Trim(), StringComparison.OrdinalIgnoreCase))
            .Select(s => s.Office)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(x => x)];
    }

    // start: 2026-12-07
    // Newest approved request of the user whose Topdesk case is not finished/closed yet
    private async Task<AccessRequestModel?> OpenCase(string? username)
    {
        if (string.IsNullOrEmpty(username))
            return null;

        var approved = (await GetRequests()).Values
            .Where(x => x.Approved == true && !string.IsNullOrEmpty(x.CaseNumber)
                && string.Equals(x.Username, username, StringComparison.OrdinalIgnoreCase))
            .OrderByDescending(x => x.DecisionDate)
            .ToList();

        foreach (var request in approved)
        {
            try
            {
                var res = await _topdesk.GetData<Dictionary<string, object>>($"incidents/number/{request.CaseNumber}");
                var status = res != null && res.TryGetValue("processingStatus", out var st) && st is Newtonsoft.Json.Linq.JObject jo
                    ? jo["name"]?.ToString() : null;

                if (!string.Equals(status, "Slutförd", StringComparison.OrdinalIgnoreCase)
                    && !string.Equals(status, "Stängd", StringComparison.OrdinalIgnoreCase))
                    return request;
            }
            catch (Exception ex)
            {
                // Topdesk not reachable: treat the case as open, the user can not send a duplicate request
                _logger.LogWarning("Topdesk case {case} status could not be checked: {msg}", request.CaseNumber, ex.Message);
                return request;
            }
        }

        return null;
    }
    // end

    // Manager's division: saved on the request, looked up in AD for older requests
    private string? ManagerDivision(AccessRequestModel request)
    {
        if (!string.IsNullOrWhiteSpace(request.ManagerDivision))
            return request.ManagerDivision;

        try
        {
            using var manager = !string.IsNullOrEmpty(request.ManagerUsername)
                ? _provider.FindUser(request.ManagerUsername)
                : (!string.IsNullOrEmpty(request.ManagerEmail) ? _provider.FindUserByEmail(request.ManagerEmail) : null);
            return manager?.Division;
        }
        catch (Exception ex)
        {
            _logger.LogWarning("Manager division not found for access request {id}: {msg}", request.Id, ex.Message);
            return null;
        }
    }
    // end

    // Scope of the approved permissions, for the Topdesk case and the requester's email
    private static string ScopeHtml(AccessRequestModel request)
    {
        StringBuilder sb = new();
        if (request.ApprovedGroups.Contains("Personal", StringComparer.OrdinalIgnoreCase))
        {
            sb.Append("<b>Personal:</b><br/>");
            if (request.ApprovedAllEmployees)
                sb.Append($"<b>&emsp;- Alla medarbetare till chef:</b> {Encode(request.ManagerName)}<br/>");
            if (request.ApprovedOffices.Count > 0)
                sb.Append($"<b>&emsp;- Arbetsplatser:</b> {Encode(string.Join(", ", request.ApprovedOffices))}<br/>");
            sb.Append("<br/>");
        }
        if (request.ApprovedGroups.Contains("Studenter", StringComparer.OrdinalIgnoreCase) && request.ApprovedSchools.Count > 0)
            sb.Append($"<b>Studenter – skolor:</b> {Encode(string.Join(", ", request.ApprovedSchools))}<br/><br/>");
        return sb.ToString();
    }
    // end

    private async Task<object> Error(Exception ex, string name)
    {
        _logger.LogError("Something went wrong. Error: => {0}. Function: {1}", ex.Message, name);
        return await _help.Error(ex);
    }

    // Adds the approved groups and scope to the user's entry in catalogs/moderators.
    // Manager is saved as in AD, so the next rebuild of the catalog keeps these permissions.
    private async Task SaveModeratorPermissions(AccessRequestModel request)
    {
        var moderators = await _localFile.GetEncryptedFile<List<User>>("catalogs/moderators") ?? [];
        var moderator = moderators.FirstOrDefault(x => string.Equals(x.Username, request.Username, StringComparison.OrdinalIgnoreCase));

        if (moderator == null)
        {
            using var directoryUser = _provider.FindUser(request.Username)
                ?? throw new Exception($"Användaren {request.Username} hittades inte i Active Directory.");

            moderator = new User
            {
                Username = directoryUser.SamAccountName,
                DisplayName = directoryUser.DisplayName,
                Email = directoryUser.EmailAddress,
                Office = directoryUser.Office,
                Title = directoryUser.Title,
                ElectedRepresentative = directoryUser.ElectedRepresentative,
                Department = directoryUser.Department,
                Division = directoryUser.Division,
                Manager = directoryUser.Manager
            };
            moderator.Managers = _provider.GetUserManagers(moderator);
            moderators.Add(moderator);
        }

        var permissions = moderator.Permissions ??= new PermissionsModel();
        static List<string> Merge(List<string>? current, IEnumerable<string> added)
            => [.. (current ?? []).Concat(added).Where(x => !string.IsNullOrWhiteSpace(x))
                .Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(x => x, StringComparer.OrdinalIgnoreCase)];

        permissions.Groups = Merge(permissions.Groups, request.ApprovedGroups);

        if (request.ApprovedGroups.Contains("Personal", StringComparer.OrdinalIgnoreCase))
        {
            // "All my employees": the approving manager, in the same format as the catalog rebuild (CN of the manager)
            if (request.ApprovedAllEmployees)
            {
                var managerName = moderator.Manager?.StartsWith("CN=", StringComparison.OrdinalIgnoreCase) == true && moderator.Manager.Contains(',')
                    ? moderator.Manager[3..moderator.Manager.IndexOf(',')].Trim()
                    : request.ManagerName;
                if (!string.IsNullOrEmpty(managerName))
                    permissions.Managers = Merge(permissions.Managers, [managerName]);
            }
            permissions.Offices = Merge(permissions.Offices, request.ApprovedOffices);
        }

        if (request.ApprovedGroups.Contains("Studenter", StringComparer.OrdinalIgnoreCase))
            permissions.Schools = Merge(permissions.Schools, request.ApprovedSchools);

        await _localFile.EncryptToFile(moderators.OrderBy(o => o.DisplayName).ToList(), "catalogs/moderators"); // 2026-12-22 14:45 - renamed (spelling)

        // Cached group lists of the user are built from the permissions
        _cache.Remove($"personal:{request.Username?.ToLower()}");
        _cache.Remove($"studenter:{request.Username?.ToLower()}");
    }
    #endregion
}
// end