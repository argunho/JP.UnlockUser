using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using System.Text;

namespace UnlockUser.Server.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class TopdeskController(
    DashboardService dashboard,
    TopdeskService topdesk,
    ICredentialsService credentials,
    ILocalFileService localFile,
    IHelpService help,
    IMemoryCache cache,
    IRefreshLockService lockService,
    ILogger<TopdeskController> logger) : ControllerBase
{
    private readonly DashboardService _dashboard = dashboard;
    private readonly TopdeskService _topdesk = topdesk;
    private readonly ICredentialsService _credentials = credentials;
    private readonly ILocalFileService _localFile = localFile;
    private readonly IHelpService _help = help;
    private readonly IMemoryCache _cache = cache;
    private readonly IRefreshLockService _lockService = lockService;
    private readonly ILogger<TopdeskController> _logger = logger;

    #region GET
    // start: 2026-12-18 - split cases (without AccessRequestId) and access request cases (with AccessRequestId)
    // Get cases
    [HttpGet("cases")]
    [Authorize(Roles = "DevelopTeam,ITGroup,KCGroup,UUGroup,UUAdmin")]
    public async Task<IActionResult> GetCases() => await GetCaseList(false);

    // Get access request cases
    [HttpGet("cases/requests")]
    [Authorize(Roles = "DevelopTeam,UUGroup,UUAdmin")]
    public async Task<IActionResult> GetAccessRequestCases() => await GetCaseList(true);
    

    [HttpGet("case/trail/{number:int}")]
    [Authorize(Roles = "DevelopTeam,ITGroup,UUGroup,UUAdmin")]
    public async Task<IActionResult> GetCaseTrail(int number)
    {
        try
        {
            var trails = await _topdesk.GetData<List<CaseTrailModel>>($"incidents/number/{number}/progresstrail");
            return Ok(trails);
        }
        catch (Exception ex)
        {
            return BadRequest(await Error(ex, nameof(GetCases)));
        }
    }
    #endregion

    #region POST
    [HttpPost("case/kc-group")]
    [Authorize(Roles = "DevelopTeam,ITGroup,KCGroup")]
    public async Task<IActionResult> PostKCCase(CaseCatalogModel model)
    {
        try
        {
            if (model.Employees == null || model.Employees?.Count == 0)
                return Ok(_help.Warning("Inga användare kunde hittas för godkännande."));

            var moderators = await _localFile.GetEncryptedFile<List<User>>("catalogs/moderators");
            var moderator = moderators?.FirstOrDefault(x => x.Username != null && x.Username.Equals(model.Username?.ToString(), StringComparison.OrdinalIgnoreCase));
            if (moderator == null)
                return Ok(_help.NotFound($"Användaren {model.Username}"));

            // Case caller data (current user)
            var claims = _credentials.GetClaims(["email", "displayName"]);
            claims!.TryGetValue("email", out string? email);
            claims.TryGetValue("displayName", out string? name);


            var date = DateTime.Now;
            StringBuilder _case = new();
            _case.Append("<br/><b>Beskrivning:</b><br/>");
            _case.Append("Vänligen ge följande användare godkännandebehörighet i UnlockUser:<br/><br/>");
            _case.Append("<b>UnlockUser användare:</b></br>");
            _case.Append($"<b>&emsp;- Namn:</b> {moderator.DisplayName}<br/>");
            _case.Append($"<b>&emsp;- Användarnamn:</b> {moderator.Username}<br/>");
            _case.Append($"<b>&emsp;- E-postadress:</b> {moderator.Email}<br/>");
            _case.Append($"<b>&emsp;- Office:</b> {moderator.Office}<br/>");
            _case.Append($"<b>&emsp;- Department:</b> {moderator.Department}<br/>");
            _case.Append("<br/><br/>");
            _case.Append("Behörigheten ska ge användaren möjlighet att godkänna åtkomst för namngivna användare att ändra/låsa upp lösenord för utvalda anställda i UnlockUser.");
            _case.Append("<br/><br/>");
            _case.Append("<b>Utvalda anställda:</b><br/>");
            _case.Append("<ul>");

            int index = 1;

            var users = await _dashboard.GetStoredUsersGroup("personal");
            users ??= [];

            foreach (var un in model.Employees!)
            {
                var user = users.FirstOrDefault(x => x.Username == un);
                if (user == null)
                    continue;

                _case.Append("<li class=\"case-li\">");
                _case.Append($"<b>Anställd: {(index < 10 ? "0" : "")}{index}</b><br/>");
                _case.Append($"<b>&emsp;- Namn:</b> {user.DisplayName}<br/>");
                _case.Append($"<b>&emsp;- Användarnamn:</b> {user.Username}<br/>");
                _case.Append($"<b>&emsp;- E-postadress:</b> {user.Email}<br/>");
                _case.Append($"<b>&emsp;- Office:</b> {user.Office}<br/><br/>");
                _case.Append("</li>");
                index++;
            }
            _case.Append("</ul>");
            if (model.Text != null)
                _case.Append($"<br/><br/>{model.Text}");
            _case.Append("<br/><br/>");
            _case.Append("<b>Ärendet har registrerats av Kontaktcenter.</b>");

            string description = "UnlockUser: Behörighet för lösenordsändring.";
            if (model.Title != null)
                description += $" {model.Title}";

            IncidentCase incident = new()
            {
                Description = description,
                Caller = new Caller
                {
                    Email = email ?? null,
                    DynamicName = name ?? null,
                },
                TargetDate = date.AddHours(7).ToString("O")[..23],
                Request = _case.ToString()
            };

            var res = await _topdesk.SendData(incident, "incidents");
            if (res is not null)
            {
                model.Title = incident.Description;
                model.Text = _case.ToString();
                _ = Task.Run(async () => await SaveCase(res, model));
            }

            _logger.LogTrace("KC-case. Topdesk-ärende inskickat av {user}. Date: {date}", name, model.Date);

            return Ok();
        }
        catch (Exception ex)
        {
            return BadRequest(await Error(ex, nameof(PostKCCase)));
        }
    }

    [HttpPost("case")]
    public async Task<IActionResult> PostModeratorCase(CaseCatalogModel model)
    {
        try
        {
            if (model.Text == null)
                return Ok(_help.Warning("Text fält är obligatoriskt att fylla i."));

            // Case caller data (current user)
            var claims = _credentials.GetClaims(["email", "displayName", "office"]);
            claims!.TryGetValue("email", out string? email);
            claims.TryGetValue("displayName", out string? name);
            claims.TryGetValue("office", out string? office);

            var date = DateTime.Now;
            StringBuilder _case = new();
            _case.Append("<br/><br/><b>Ärende från UnlockUser.</b>");
            _case.Append("<br/><br/><b>Beskrivning:</b><br/>");

            _case.Append($"<br/>{model.Text}");
            _case.Append($"<br/><br/><b>Ärendet har registrerats av {name}. </b>");

            string description = $"UnlockUser: {model.Title ?? "Ärende"}";

            IncidentCase incident = new()
            {
                Description = description,
                Caller = new Caller
                {
                    Email = email ?? null,
                    DynamicName = name ?? null,
                },
                TargetDate = date.AddHours(7).ToString("O")[..23],
                Request = _case.ToString()
            };

            var res = await _topdesk.SendData(incident, "incidents");
            if (res is not null)
            {
                model.Title = incident.Description;
                model.Text = _case.ToString();
                _ = Task.Run(async () => await SaveCase(res, model));
            }

            _logger.LogTrace("User-case. Topdesk-ärende inskickat av {user}. Date: {date}", email, model.Date);
            return Ok();
        }
        catch (Exception ex)
        {
            return BadRequest(await Error(ex, nameof(PostModeratorCase)));
        }
    }

    [Authorize(Roles = "DevelopTeam,ITGroup,UUGroup,UUAdmin")] // 2026-10-01
    [HttpPost("approve/case/permissions")] // 2026-10-01
    public async Task<IActionResult> PostApproveCase(CaseModel model)
    {
        try
        {
            string? number = model.Number;
            if (string.IsNullOrEmpty(number))
                return Ok(_help.Warning("Topdesk-ärendenummer saknas."));

            Dictionary<string, CaseCatalogModel> cases =
                await _localFile.GetEncryptedFile<Dictionary<string, CaseCatalogModel>>("catalogs/cases") ?? [];
            if (cases == null || cases?.Count == 0 || !cases!.TryGetValue(number, out var caseToApprove))
                return Ok(_help.NotFound("Ärende"));

            await _dashboard.UpdateApprovedEmployees(caseToApprove.Username!, caseToApprove.Employees);

            if (model.Close)
            {
                _ = Task.Run(async () =>
                {
                    var incident = new
                    {
                        processingStatus = new
                        {
                            Id = "da371597-382a-4e29-979e-26b7f75e41dd"
                        }
                    };

                    await _topdesk.SendData(incident, $"incidents/number/{number}", "Put");
                    cases.Remove(number);
                    await _localFile.EncrypteToFile(cases, "catalogs/cases");
                });
            }

            return Ok();
        }
        catch (Exception ex)
        {
            return BadRequest(await Error(ex, nameof(PostApproveCase)));
        }
    }
    #endregion

    #region PUT
    [HttpPut("case/{number:int}/reply")]
    [Authorize(Roles = "DevelopTeam,ITGroup,UUGroup,UUAdmin")]
    public async Task<IActionResult> UpdateCase(int number, CaseTrailFormModel model)
    {
        try
        {
            if (!ModelState.IsValid)
                return Ok(_help.Warning("Obligatoriska uppgifter saknas."));

            var update = new
            {
                action = model.Action,
                actionInvisibleForCaller = model.Invisible
            };
            await _topdesk.SendData(update, $"incidents/number/{number}", "Patch");

            if (model.Close)
            {
                await CloseCase(number.ToString());
            }

            return Ok();
        } catch(Exception ex)
        {
            return BadRequest(await Error(ex, nameof(UpdateCase)));
        }
    }
    #endregion

    #region DELETE
    [HttpDelete("case/{number}")]
    [HttpDelete("case/{number}/{close}")]
    [Authorize(Roles = "DevelopTeam,ITGroup,UUGroup,UUAdmin")]
    public async Task<IActionResult> DeleteCase(string number, bool close = false)
    {
        string lockKey = "delete_case";
        if (_lockService.TryStart(lockKey, out var waitTask))
        {
            try
            {
                Dictionary<string, CaseCatalogModel> cases =
                    await _localFile.GetEncryptedFile<Dictionary<string, CaseCatalogModel>>("catalogs/cases") ?? [];
                if (cases == null || cases?.Count == 0)
                    return Ok(_help.NotFound("Ärende"));
                else if (cases!.ContainsKey(number))
                {
                    cases.Remove(number);
                    if (close)
                    {
                        await CloseCase(number);
                    }
                }
                else
                    return Ok(_help.NotFound("Ärende"));

                await _localFile.EncrypteToFile(cases, "catalogs/cases");
            }
            catch (Exception ex)
            {
                return BadRequest(await Error(ex, nameof(DeleteCase)));
            }
            finally
            {
                _lockService.Finish(lockKey);
            }
        }

        return Ok();
    }

    [HttpDelete("case/new/{number}/{date}")]
    [Authorize(Roles = "DevelopTeam,ITGroup,KCGroup,UUGroup,UUAdmin")]
    public async Task<IActionResult> DeleteNewCase(string number, string date)
    {
        var currentDate = DateTime.Now;
        if (DateTime.TryParse(date, out DateTime regDate) && currentDate.AddMinutes(-15) > regDate)
            return Ok(_help.Warning("Ärendet registrerades för över 15 minuter sedan och kan inte tas bort med dina nuvarande behörigheter."));

        return await DeleteCase(number, true);
    }
    #endregion

    #region Helpers
    private List<CaseViewModel> Cases(Dictionary<string, CaseCatalogModel> cases)
    {
        return [.. cases?.Select(s => new CaseViewModel {
                Id = s.Key, // 2026-10-01
                Primary = s.Value.AccessRequestId != null ? $"Behörighetsansökan – ärende nummer: {s.Key}" : $"Ärende nummer: {s.Key}", // 2026-12-07
                Secondary = s.Value.Date.ToString("g"),
                Hidden = $"<h3>{s.Value.Title}</h3><br/>{s.Value.Text}",
                HasActions = s.Value.Employees?.Count > 0,
                OlderThan = (int)(DateTime.Now - s.Value.Date).TotalMinutes,
                AccessRequestId = s.Value.AccessRequestId // 2026-12-07
            })!];
    }

    private async Task SaveCase(Dictionary<string, object> res, CaseCatalogModel model)
    {
        try
        {
            string? number = null;
            if (res.TryGetValue("number", out var num) && num != null)
                number = num.ToString();

            if (string.IsNullOrEmpty(number))
                return;

            var cases = await _localFile.GetEncryptedFile<Dictionary<string, CaseCatalogModel>>("catalogs/cases") ?? [];
            cases.Add(number, model);
            await _localFile.EncrypteToFile(cases, "catalogs/cases");
        }
        catch (Exception ex)
        {
            await Error(ex, nameof(SaveCase));
        }
    }

    private async Task CloseCase(string number)
    {
        _ = Task.Run(async () =>
        {
            var status = new CaseStatusUpdateModel
            {
                Status = new StatusModel
                {
                    Id = "da371597-382a-4e29-979e-26b7f75e41dd" // Stängd
                }
            };
            await _topdesk.SendData(status, $"incidents/number/{number}", "Put");
        });
    }
    
    // start: 2026-12-18 - 
    private async Task<IActionResult> GetCaseList(bool onlyRequests)
    {
        try
        {
            Dictionary<string, CaseCatalogModel> cases =
                await _localFile.GetEncryptedFile<Dictionary<string, CaseCatalogModel>>("catalogs/cases") ?? [];
            if (cases == null || cases?.Count == 0)
                return Ok();

            string cacheKey = "cases_checked";
            _cache.TryGetValue(cacheKey, out bool isChecked);

            // Check cases
            if (!isChecked)
            {
                string lockKey = "check_cases";
                if (_lockService.TryStart(lockKey, out var waitTask))
                {
                    try
                    {
                        var caseNumbersToRemove = new List<string>();

                        foreach (var @case in cases)
                        {
                            var caseNumber = @case.Key;
                            var res = await _topdesk.GetData<Dictionary<string, object>>($"incidents/number/{caseNumber}");
                            if (res == null || !res.TryGetValue("processingStatus", out dynamic? status)
                                || (string.Equals(status.name.ToString(), "Slutförd", StringComparison.OrdinalIgnoreCase)
                                || string.Equals(status.name.ToString(), "Stängd", StringComparison.OrdinalIgnoreCase)))
                            {
                                caseNumbersToRemove.Add(caseNumber);
                            }
                        }

                        if (caseNumbersToRemove.Count > 0)
                        {
                            foreach (var caseNumber in caseNumbersToRemove)
                            {
                                cases.Remove(caseNumber);
                            }
                            await _localFile.EncrypteToFile(cases, "catalogs/cases");
                        }
                    }
                    catch (Exception ex)
                    {
                        await _help.Error(ex, nameof(GetCases));
                    }
                    finally
                    {
                        _lockService.Finish(lockKey);
                    }
                }

                _cache.Set(cacheKey,
                    true,
                    new MemoryCacheEntryOptions
                    {
                        SlidingExpiration = TimeSpan.FromMinutes(5),
                        AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(10)
                    });

                if (cases == null || cases?.Count == 0)
                    return Ok();
            }

            // start: 2026-12-07 - link access request cases created before AccessRequestId existed
            if (cases!.Values.Any(x => x.AccessRequestId == null))
            {
                var requests = await _localFile.GetEncryptedFile<Dictionary<string, AccessRequestModel>>("catalogs/access-requests") ?? [];
                bool linked = false;
                foreach (var @case in cases.Where(x => x.Value.AccessRequestId == null))
                {
                    var request = requests.Values.FirstOrDefault(x => string.Equals(x.CaseNumber, @case.Key, StringComparison.OrdinalIgnoreCase));
                    if (request == null)
                        continue;

                    @case.Value.AccessRequestId = request.Id;
                    linked = true;
                }

                if (linked)
                    await _localFile.EncrypteToFile(cases, "catalogs/cases");
            }
            // end

            List<CaseViewModel> list = [.. Cases(cases).Where(x => (x.AccessRequestId != null) == onlyRequests)]; // 2026-12-18

            return Ok(new
            {
                list = _credentials.GetClaim("openAccess") != null ? list : [.. list.Where(x => x.HasActions == true)],
                removable = _credentials.GetClaim("openAccess") != null
            });
        }
        catch (Exception ex)
        {
            return BadRequest(await Error(ex, nameof(GetCases)));
        }
    }

    private async Task<object> Error(Exception ex, string name)
    {
        _logger.LogError("Something went wrong. Error: => {0}. Function: {1}", ex.Message, name);
        return await _help.Error(ex);
    }
    
    #endregion
}
