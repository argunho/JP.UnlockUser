using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory; // 2026-12-28 13:45

namespace UnlockUser.Server.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize(Roles = "DevelopTeam,Manager,ITGroup,UUGroup,UUAdmin")]
public class SendEmailController(ILocalMailService service, IHelpService helpService, ILocalFileService localFileService, IMemoryCache memoryCache, DashboardService dashboardService, ILogger<SendEmailController> logger) : ControllerBase // 2026-12-28 13:45 - memoryCache, 2026-12-28 14:00 - dashboardService
{
    private readonly ILocalMailService _service = service;
    private readonly IHelpService _helpService = helpService;
    private readonly ILocalFileService _localFileService = localFileService;
    private readonly ILogger<SendEmailController> _logger = logger;
    private readonly IMemoryCache _cache = memoryCache; // 2026-12-28 13:45
    private readonly DashboardService _dashboardService = dashboardService; // 2026-12-28 14:00

    // start: 2026-12-28 13:45
    #region GET
    // "Skicka mail" with "Urval": names and e-mail addresses to pick the receivers from.
    // source: chefer (catalogs/managers), moderatorer (catalogs/moderators) or anstallda (the cached employees)
    [HttpGet("receivers/{source}")]
    public async Task<IActionResult> GetReceivers(string source)
    {
        try
        {
            await _dashboardService.GetCachedGroupsUsers(); // 2026-12-28 14:00 - fills the employees cache if it is empty: the managers catalog has no e-mail, it comes from the employees
            _cache.TryGetValue("personal", out List<UserViewModel?>? cached);
            var employees = (cached ?? []).Where(x => x != null && !string.IsNullOrEmpty(x.Username)).Select(s => s!).ToList();

            List<User> list = source?.ToLower() switch
            {
                "chefer" => await _localFileService.GetEncryptedFile<List<User>>("catalogs/managers") ?? [],
                "moderatorer" => [.. await _localFileService.GetEncryptedFile<List<UserViewModel>>("catalogs/moderators") ?? []],
                "anstallda" => [.. employees.Where(x => !x.ElectedRepresentative)],
                _ => []
            };

            var receivers = list
                .Select(x => new
                {
                    name = x.DisplayName ?? x.Username,
                    // a manager in the catalog can be saved without e-mail: take it from the cached employees
                    email = !string.IsNullOrEmpty(x.Email) ? x.Email
                        : employees.FirstOrDefault(e => string.Equals(e.Username, x.Username, StringComparison.OrdinalIgnoreCase))?.Email,
                    office = x.Office
                })
                .Where(x => !string.IsNullOrEmpty(x.email) && _helpService.CheckEmail(x.email!.Trim()))
                .DistinctBy(x => x.email, StringComparer.OrdinalIgnoreCase)
                .OrderBy(x => x.name, StringComparer.OrdinalIgnoreCase)
                .ToList();

            return Ok(receivers);
        }
        catch (Exception ex)
        {
            _logger.LogError("{Method} Error: {Message}", nameof(GetReceivers), ex.Message);
            return Ok(new List<object>());
        }
    }
    #endregion
    // end

    #region POST
    [HttpPost]
    public async Task<IActionResult> Send(SendEmailFormModel model)
    {
        try
        {
            if (!ModelState.IsValid)
                return Ok(_helpService.Invalid());

            HashSet<string> receivers = [];
            if (!string.IsNullOrEmpty(model.Group) && !string.Equals(model.Group, "Ingen", StringComparison.OrdinalIgnoreCase)
                && !string.Equals(model.Group, "Urval", StringComparison.OrdinalIgnoreCase)) // 2026-12-28 13:20 - "Urval" (was "Ingen"): only the chosen addresses (13:30 - Urval, was Valfria)
            {
                var moderators = await _localFileService.GetEncryptedFile<List<UserViewModel>>("catalogs/moderators") ?? [];
                var emails = string.Equals(model.Group, "Alla", StringComparison.OrdinalIgnoreCase)
                    ? [.. moderators.Select(s => s.Email!)]
                    : moderators.Where(x => x.Permissions!.Groups.Contains(model.Group, StringComparer.OrdinalIgnoreCase)).Select(s => s.Email)!.ToList();

                if (emails.Count == 0)
                    return Ok(_helpService.Warning("E-postmottagare hittades inte."));

                foreach (var email in emails)
                {
                    if (email != null && _helpService.CheckEmail(email!.Trim()))
                        receivers.Add(email!.Trim());
                }
            }

            // start: 2026-12-28 14:15 - Urval: the chosen e-mail addresses are the receivers
            foreach (var email in model.Emails ?? [])
            {
                if (email != null && _helpService.CheckEmail(email.Trim()))
                    receivers.Add(email.Trim());
            }
            // end

            if (model.CopyTo?.Count > 0)
            {
                foreach (var email in model.CopyTo)
                {
                    if (email != null && _helpService.CheckEmail(email!.Trim()))
                        receivers.Add(email!.Trim());
                }
            }

            if(receivers.Count == 0)
                return Ok(_helpService.Warning("E-postmottagare hittades inte."));

            await _service.SendMail([.. receivers], model.Subject!, model.Message!);

            return Ok();
        }
        catch (Exception ex)
        {
            _logger.LogError("Error occured with attempt sen email to users. Error: {0}", ex.Message);
            return BadRequest(await _helpService.Error(ex));
        }
    }
    #endregion
}
