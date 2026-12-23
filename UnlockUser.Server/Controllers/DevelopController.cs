using Microsoft.AspNetCore.Authorization; // 2026-12-22 16:10
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;

namespace UnlockUser.Server.Controllers;

[Route("api/[controller]")]
[ApiController]
public class DevelopController(IADService provider, IMemoryCache memoryCache, IGoogleService googleService,  // 2026-12-22 14:45 - renamed (spelling)
    IWebHostEnvironment env, DashboardService dashboardService, IEduCloudService eduCloudService, ICredentialsService credentialsService, ILogger<DevelopController> logger) : ControllerBase // 2026-12-21 - dashboardService // 2026-12-22 14:45 - renamed (spelling) // 2026-12-23 12:35 - eduCloudService // 2026-12-23 14:30 - credentialsService
{
    private readonly DashboardService _dashboardService = dashboardService; // 2026-12-21
    private readonly IEduCloudService _eduCloudService = eduCloudService; // 2026-12-23 12:35
    private readonly ICredentialsService _credentials = credentialsService; // 2026-12-23 14:30
    private readonly IADService _provider = provider;
    private readonly IMemoryCache _cache = memoryCache;
    private readonly IGoogleService _googleService = googleService;
    private readonly IWebHostEnvironment _env = env;
    private readonly ILogger<DevelopController> _logger = logger; // 2026-12-22 14:45 - renamed (spelling)

    #region GET Unathorized
    [HttpGet("students")]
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

    // start: 2026-12-22 16:10
    // Draft: all students from AD (OU=Students) and the students cached from Google ("studenter").
    // The comparison is left to finish (see TODO).
    [HttpPost("students/compare")]
    [Authorize(Roles = "DevelopTeam")]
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
    [Authorize(Roles = "DevelopTeam")] // 2026-12-23 14:30 - needed: the entered username is checked against the logged in user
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


    #endregion

}
