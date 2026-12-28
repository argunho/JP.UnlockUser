using Microsoft.AspNetCore.Authorization; // 2026-12-22 16:10
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;

namespace UnlockUser.Server.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize(Roles = "DevelopTeam")] // 2026-12-23 20:45 - one rule for the whole controller, the open GET methods have [AllowAnonymous]
public class DevelopController(IADService provider, IMemoryCache memoryCache, IGoogleService googleService,  // 2026-12-22 14:45 - renamed (spelling)
    IWebHostEnvironment env, DashboardService dashboardService, IEduCloudService eduCloudService, ICredentialsService credentialsService, IConfiguration config, ILogger<DevelopController> logger) : ControllerBase // 2026-12-21 - dashboardService // 2026-12-22 14:45 - renamed (spelling) // 2026-12-23 12:35 - eduCloudService // 2026-12-23 14:30 - credentialsService // 2026-12-23 18:20 - config
{
    private readonly DashboardService _dashboardService = dashboardService; // 2026-12-21
    private readonly IEduCloudService _eduCloudService = eduCloudService; // 2026-12-23 12:35
    private readonly ICredentialsService _credentials = credentialsService; // 2026-12-23 14:30
    private readonly IConfiguration _config = config; // 2026-12-23 18:20
    private readonly IADService _provider = provider;
    private readonly IMemoryCache _cache = memoryCache;
    private readonly IGoogleService _googleService = googleService;
    private readonly IWebHostEnvironment _env = env;
    private readonly ILogger<DevelopController> _logger = logger; // 2026-12-22 14:45 - renamed (spelling)

    #region GET Unathorized // 2026-12-23 20:45 - [AllowAnonymous] on each method
    [HttpGet("students")]
    [AllowAnonymous] // 2026-12-23 20:45 - stays open with [Authorize] on the controller
    public async Task<IActionResult> GetStudents([FromQuery] string? date, [FromQuery] bool clear = false)
    {
        if (!_env.IsDevelopment())
            return Ok();
        DateTime currentDate = DateTime.Now;
        if (date == null || Convert.ToDateTime(date).Date != currentDate.Date)
            return Ok();

        if (clear)
            ((MemoryCache)_cache).Clear();

        var users = await _googleService.GetStudentsFromGoogleApi();
        return Ok(users);
    }

    [HttpGet("users")]
    [AllowAnonymous] // 2026-12-23 20:45 - stays open with [Authorize] on the controller
    public async Task<IActionResult> GetUsers([FromQuery] string? date, [FromQuery] bool clear = false)
    {
        if (!_env.IsDevelopment())
            return Ok();
        DateTime currentDate = DateTime.Now;
        if (date == null || Convert.ToDateTime(date).Date != currentDate.Date)
            return Ok();

        if (clear)
            ((MemoryCache)_cache).Clear();

        var users = await _googleService.GetUsers();
        return Ok(users);
    }

    [HttpGet("user/by")]
    [AllowAnonymous] // 2026-12-23 20:45 - stays open with [Authorize] on the controller
    public async Task<IActionResult> GetUser(
        [FromQuery] string email,
        [FromQuery] string? date,
        [FromQuery] bool clear = false,
        [FromQuery] bool adSearch = false)
    {
        if (!_env.IsDevelopment())
            return Ok();
        DateTime currentDate = DateTime.Now;
        if (date == null || Convert.ToDateTime(date).Date != currentDate.Date)
            return Ok();

        if (clear)
            ((MemoryCache)_cache).Clear();

        if (adSearch)
        {
            var userPrincipal = _provider.FindUserByEmail(email);
            if (userPrincipal == null)
                return NotFound($"User with email '{email}' not found");
            else
            {
                var modifiedUser = new UserViewModel(new Models.User
                {
                    Username = userPrincipal.SamAccountName,
                    DisplayName = userPrincipal.DisplayName,
                    Title = userPrincipal.Title,
                    IdentityNumber = userPrincipal.IdentityNumber,
                    Email = userPrincipal.Email,
                    Office = userPrincipal.Office,
                    Department = userPrincipal.Department,
                    Division = userPrincipal.Division,
                    Manager = userPrincipal.Manager,
                    IsLocked = userPrincipal.AccountLockoutTime != null
                });

                return Ok(modifiedUser);
            }
        }

        var user = await _googleService.GetUser(email);
        return Ok(user);
    }

    // start: 2026-12-21
    // Development only: fills the group cache from the local file (Google/AD only when the file is missing or older than 18 h).
    // renew=true reloads from Google/AD and writes the file again.
    [HttpGet("cache/load")]
    [AllowAnonymous] // 2026-12-23 20:45 - stays open with [Authorize] on the controller
    public async Task<IActionResult> LoadCacheFromFile([FromQuery] string? date, [FromQuery] bool renew = false)
    {
        if (!_env.IsDevelopment())
            return NotFound();
        if (date == null || Convert.ToDateTime(date).Date != DateTime.Now.Date)
            return Ok();

        var (loaded, savedAt) = await _dashboardService.LoadDevCache(renew);
        return Ok(new { loaded, savedAt });
    }
    // end

    // start: 2026-12-23 18:20 // 2026-12-23 18:40 - in the GET region
    // Lists for the "Lägg till i grupp" block in Settings: the app's AD groups from appsettings
    // (without the Studenter and Politiker groups) and the employees (without politicians)
    [HttpGet("group/options")]
    public IActionResult GetGroupOptions()
    {
        try
        {
            var groups = OptionGroups(); // 2026-12-23 20:10 - shared with group/add

            _cache.TryGetValue("personal", out List<UserViewModel?>? employees);
            var users = (employees ?? [])
                .Where(x => x != null && !string.IsNullOrEmpty(x.Username) && !x.ElectedRepresentative)
                .DistinctBy(x => x!.Username, StringComparer.OrdinalIgnoreCase)
                .OrderBy(x => x!.DisplayName, StringComparer.OrdinalIgnoreCase)
                .Select(s => new { id = s!.Username, primary = s.DisplayName, secondary = s.Username })
                .ToList();

            return Ok(new { groups, users });
        }
        catch (Exception ex)
        {
            _logger.LogError("GetGroupOptions: {msg}", ex.Message);
            return Ok(new { groups = new List<string>(), users = new List<object>() });
        }
    }
    // end
    #endregion

    #region POST // 2026-12-23 18:40 - POST methods in their own region
    // start: 2026-12-22 16:10
    // Draft: all students from AD (OU=Students) and the students cached from Google ("studenter").
    // The comparison is left to finish (see TODO).
    [HttpPost("students/compare")]
    public async Task<IActionResult> CompareStudents()
    {
        try
        {
            var adStudents = _provider.GetStudents();
            var googleStudents = await _googleService.GetStudentsFromGoogleApi() ?? [];

            // TODO: compare adStudents with googleStudents (extensionAttribute1 = IdentityNumber)

            return Ok(new
            {
                adCount = adStudents.Count,
                googleCount = googleStudents.Count,
                adStudents,
                googleStudents
            });
        }
        catch (Exception ex)
        {
            _logger.LogError($"{nameof(CompareStudents)} Error: {{Message}}", ex.Message);
            return Ok(new { color = "error", msg = $"Kunde inte hämta studenter: {ex.Message}" });
        }
    }
    // end

    // start: 2026-12-23 12:35
    // Runs EduCloudService.UpdateStudents: writes the EduCloud e-mail into extensionAttribute9 of AD students where it differs.
    // Writes to AD! The result (updated count) is in the server log.
    [HttpPost("students/update")]
    public async Task<IActionResult> UpdateStudents([FromBody] StudentsUpdateFormModel model) // 2026-12-23 14:10 - AD credentials
    {
        // start: 2026-12-23 14:10
        if (!ModelState.IsValid)
            return Ok(new { color = "warning", msg = "Användarnamn och lösenord krävs." });
        // end

        // start: 2026-12-23 14:30
        // AD writes are made only with the logged in user's own credentials
        var currentUsername = _credentials.GetClaim("username");
        if (string.IsNullOrEmpty(currentUsername) || !string.Equals(model.Username?.Trim(), currentUsername, StringComparison.OrdinalIgnoreCase))
            return Ok(new { color = "warning", msg = "Använd ditt eget användarnamn och lösenord." });
        // end

        try
        {
            await _eduCloudService.UpdateStudents(model.Username!, model.Password!); // 2026-12-23 14:10
            return Ok(new { color = "success", msg = "Studenterna har uppdaterats, se loggen för resultatet." });
        }
        catch (Exception ex)
        {
            _logger.LogError("{Method} Error: {Message}", nameof(UpdateStudents), ex.Message);
            return Ok(new { color = "error", msg = $"Uppdateringen misslyckades: {ex.Message}" });
        }
    }
    // end

    // start: 2026-12-23 20:10, 2026-12-23 20:30 - add or remove (model.Remove), was group/add
    // Settings "Grupp": adds or removes the member in one of the app's AD groups (the list from group/options).
    // Writes to AD with the logged in user's own credentials, the password is never stored or logged.
    [HttpPost("group/membership")]
    public IActionResult ManageGroupMembership([FromBody] GroupMemberFormModel model)
    {
        if (!ModelState.IsValid)
            return Ok(new { color = "warning", msg = "Välj grupp och användare och ange användarnamn och lösenord." });

        var currentUsername = _credentials.GetClaim("username");
        if (string.IsNullOrEmpty(currentUsername) || !string.Equals(model.Username?.Trim(), currentUsername, StringComparison.OrdinalIgnoreCase))
            return Ok(new { color = "warning", msg = "Använd ditt eget användarnamn och lösenord." });

        if (!OptionGroups().Contains(model.GroupName!.Trim(), StringComparer.OrdinalIgnoreCase))
            return Ok(new { color = "warning", msg = "Gruppen finns inte i listan." });

        var action = model.Remove ? "remove" : "add";
        try
        {
            var result = _provider.ManageSecurityGroupMembership(model.Member!.Trim(), model.GroupName.Trim(), action, model.Username!.Trim(), model.Password);
            _logger.LogInformation("{Method}: {result} By {user}.", nameof(ManageGroupMembership), result, currentUsername);
            return Ok(new { color = "success", msg = result });
        }
        catch (Exception ex)
        {
            _logger.LogError("{Method} Error: {Message}", nameof(ManageGroupMembership), ex.Message);
            return Ok(new { color = "error", msg = $"Gruppen kunde inte ändras: {ex.Message}" });
        }
    }
    // end

    // start: 2026-12-23 20:30
    // Settings "Ändra attribut": sets one AD attribute (e.g. mail) of an employee, an empty value clears it.
    // Written with the logged in user's own credentials, the password is never stored or logged.
    [HttpPost("user/attribute")]
    public IActionResult UpdateUserAttribute([FromBody] UserAttributeFormModel model)
    {
        if (!ModelState.IsValid)
            return Ok(new { color = "warning", msg = "Välj användare, ange attribut och ditt användarnamn och lösenord." });

        var currentUsername = _credentials.GetClaim("username");
        if (string.IsNullOrEmpty(currentUsername) || !string.Equals(model.Username?.Trim(), currentUsername, StringComparison.OrdinalIgnoreCase))
            return Ok(new { color = "warning", msg = "Använd ditt eget användarnamn och lösenord." });

        var attribute = model.Attribute!.Trim();
        if (ProtectedAttributes.Contains(attribute, StringComparer.OrdinalIgnoreCase))
            return Ok(new { color = "warning", msg = $"Attributet '{attribute}' kan inte ändras här." });

        try
        {
            var result = _provider.UpdateUserAttribute(model.Member!.Trim(), attribute, model.Value, model.Username!.Trim(), model.Password!, string.IsNullOrWhiteSpace(model.Container) ? "Kommun" : model.Container); // 2026-12-28 10:40 - Container, 2026-12-28 10:50 - Kommun by default
            _logger.LogInformation("{Method}: {result} By {user}.", nameof(UpdateUserAttribute), result, currentUsername); // the value itself is not logged
            return Ok(new { color = "success", msg = result });
        }
        catch (Exception ex)
        {
            _logger.LogError("{Method} Error: {Message}", nameof(UpdateUserAttribute), ex.Message);
            return Ok(new { color = "error", msg = $"Attributet kunde inte ändras: {ex.Message}" });
        }
    }
    // end

    // start: 2026-12-23 21:00
    // Checks the employee and unlocks the account if it is locked.
    // Written with the logged in user's own credentials, the password is never stored or logged.
    [HttpPost("user/unlock")]
    public IActionResult UnlockLockedUser([FromBody] UserUnlockFormModel model)
    {
        if (!ModelState.IsValid)
            return Ok(new { color = "warning", msg = "Välj användare och ange ditt användarnamn och lösenord." });

        var currentUsername = _credentials.GetClaim("username");
        if (string.IsNullOrEmpty(currentUsername) || !string.Equals(model.Username?.Trim(), currentUsername, StringComparison.OrdinalIgnoreCase))
            return Ok(new { color = "warning", msg = "Använd ditt eget användarnamn och lösenord." });

        try
        {
            var result = _provider.UnlockLockedUser(model.Member!.Trim(), model.Username!.Trim(), model.Password!);
            _logger.LogInformation("{Method}: {result} By {user}.", nameof(UnlockLockedUser), result, currentUsername);
            return Ok(new { color = result.EndsWith("unlocked.") ? "success" : "info", msg = result });
        }
        catch (Exception ex)
        {
            _logger.LogError("{Method} Error: {Message}", nameof(UnlockLockedUser), ex.Message);
            return Ok(new { color = "error", msg = $"Kontot kunde inte låsas upp: {ex.Message}" });
        }
    }
    // end
    #endregion

    #region Helpers // 2026-12-23 20:10
    // start: 2026-12-23 20:30
    // Attributes that must not be changed from Settings (identity, password, account state and group links)
    private static readonly string[] ProtectedAttributes = ["sAMAccountName", "userPrincipalName", "distinguishedName", "cn", "name",
        "objectSid", "objectGUID", "objectClass", "objectCategory", "unicodePwd", "userPassword", "pwdLastSet",
        "userAccountControl", "memberOf", "member", "primaryGroupID", "adminCount", "servicePrincipalName"];
    // end

    // The app's AD groups from appsettings (PermissionsGroups + RolesByGroup keys) without the Studenter and Politiker groups
    private List<string> OptionGroups()
    {
        string[] excluded = ["Studenter", "Politiker"];
        var permissionsGroups = _config.GetSection("PermissionsGroups").Get<Dictionary<string, string>>() ?? [];
        var rolesByGroup = _config.GetSection("RolesByGroup").Get<Dictionary<string, string>>() ?? [];
        var excludedGroups = permissionsGroups.Where(x => excluded.Contains(x.Value, StringComparer.OrdinalIgnoreCase)).Select(s => s.Key);

        return [.. permissionsGroups.Keys.Concat(rolesByGroup.Keys)
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Except(excludedGroups, StringComparer.OrdinalIgnoreCase)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(x => x, StringComparer.OrdinalIgnoreCase)];
    }
    #endregion

}
