using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using System.Text;

namespace UnlockUser.Server.Controllers;

[Route("api/catalog")]
[Route("api/catalogs")]
[ApiController]
[Authorize]
public class CatalogController(ILocalFileService localFileService, IHelpService helpService,
    IConfiguration config, ILocalUserService localUserService, IRefreshLockService lockService, ICredentialsService credentials,
    IMemoryCache memoryCache, DashboardService dashboardService, ILogger<CatalogController> logger) : ControllerBase
{
    private readonly IConfiguration _config = config;
    private readonly IHelpService _help = helpService;
    private readonly ILocalFileService _localFileService = localFileService;
    private readonly ILocalUserService _localUserService = localUserService;
    private readonly IRefreshLockService _lockService = lockService;
    private readonly ICredentialsService _credentials = credentials;
    private readonly IMemoryCache _cache = memoryCache;
    private readonly DashboardService _dashboardService = dashboardService;
    private readonly ILogger<CatalogController> _logger = logger;

    private const string ModeratorsCatalog = "catalogs/moderators";

    #region GET
    // Get stored  employees who have permission to manage employee passwords nby group name
    [HttpGet]
    [Authorize(Roles = "DevelopTeam,ITGroup,KCGroup,UUGroup,UUAdmin")]
    public async Task<IActionResult> GetUsersByGroupName()
    {
        try
        {
            // Saved employees who have permission to manage employee passwords
            var moderators = await _localFileService.GetEncryptedFile<List<UserViewModel>>(ModeratorsCatalog) ?? [];
            var managers = await _localFileService.GetEncryptedFile<List<Manager>>("catalogs/managers") ?? [];

            // Guard against a missing/unreadable catalogs/politicians file (was throwing NRE in production and returning an empty response) — 2026-09-02 13:17
            var politicians = (await _localFileService.GetEncryptedFile<List<User>>("catalogs/politicians"))?.Select(s => new UserViewModel(s)).ToList() ?? [];
            var groups = _config.GetPermissionGroups().Select(s => s.Name).ToList(); // 2026-12-21 22:16
            var schools = await SchoolsFromFile();
            var roles = (_credentials.IsUserInRole("DevelopTeam") || _credentials.IsUserInRole("UUAdmin")) ? _config.GetSection("Roles").Get<Dictionary<string, string>>() : null;

            return Ok(new
            {
                moderators = moderators.OrderBy(x => x.Office).ToList(),
                managers,
                politicians,
                schools,
                groups,
                roles
            });
        }
        catch (Exception ex)
        {
            _logger.LogError($"Something went wrong with attempt to get catalog files. Error: {ex.Message}");
            await _help.Error(ex);
            return Ok();
        }
    }

    // Get groups
    [HttpGet("groups")]
    [Authorize(Roles = "DevelopTeam,ITGroup,UUGroup,UUAdmin")]
    public async Task<IActionResult> GetGroups()
    {
        var groups = _config.GetPermissionGroups().Select(s => s.Name).ToList(); // 2026-12-21 22:16
        return Ok(groups);
    }

    // Get schools
    [HttpGet("schools")]
    [Authorize(Roles = "DevelopTeam,ITGroup,UUGroup,UUAdmin")]
    public async Task<IActionResult> GetSchools()
    {
        var schools = await SchoolsFromFile();
        return Ok(new
        {
            list = schools,
            removable = true
        });
    }

    // Get statistics
    [HttpGet("statistics")]
    [Authorize(Roles = "DevelopTeam,UUAdmin")]
    public async Task<IActionResult> GetStatistics()
    {
        try
        {
            List<Statistics> data = await _localFileService.GetEncryptedFile<List<Statistics>>("catalogs/statistics") ?? [];
            if (data == null || data?.Count == 0)
                return Ok();

            List<ViewModel> list = [.. data?.OrderBy(x => x.Year).Select(s => new ViewModel {
                Id = s.Year.ToString(),
                Primary = s.Year.ToString(),
                Secondary = $"Byten lösenord: {s.Months.Sum(s => s.PasswordsChange)}, Upplåst konto: {s.Months.Sum(s => s.Unlocked)}",
                Values = [.. s.Months.OrderBy(o => o.Name).Select(s => new ViewModel {
                    Id = s.Name,
                    Primary = s.Name,
                    Secondary = $"Byten lösenord: {s.PasswordsChange}, Upplåst konto: {s.Unlocked}"
                })]
            })!];

            int passwordChange = 0;
            int unlockedAccount = 0;
            foreach (var year in data)
            {
                foreach (var month in year.Months)
                {
                    passwordChange += month.PasswordsChange;
                    unlockedAccount += month.Unlocked;
                }
            }

            return Ok(new
            {
                list,
                removable = IsUserInRole("DevelopTeam") || IsUserInRole("UUAdmin"),
                secondaryLabel = $"Byten lösenord: {passwordChange}, Upplåst konto: {unlockedAccount}"
            });
        }
        catch (Exception ex)
        {
            return BadRequest(await _help.Error(ex)); ;
        }
    }

    // Get all logs history files
    [HttpGet("histories")]
    [Authorize(Roles = "DevelopTeam,ITGroup,UUGroup,UUAdmin")]
    public async Task<IActionResult> GetTextFiles()
    {
        try
        {
            var histories = await _localFileService.GetEncryptedFile<List<FileViewModel>>("catalogs/histories") ?? [];
            if (histories == null || histories.Count == 0)
                return Ok();

            var historiesToView = histories?.OrderByDescending(x => x.Date).Select(s => new ViewModel
            {
                Id = s.Date!.Trim(),
                Primary = s.Name,
                Secondary = s.Date,
                Hidden = s.Description
            }).ToList();

            return Ok(new
            {
                list = historiesToView,
                removable = IsUserInRole("DevelopTeam")
            });
        }
        catch (Exception ex)
        {
            return BadRequest(await _help.Error(ex)); ;
        }
    }

    // Download history log file by id
    [HttpGet("history/{id}")]
    [Authorize(Roles = "DevelopTeam,ITGroup,UUGroup,UUAdmin")]
    public async Task<IActionResult> GetHistoryFileById(string id)
    {
        var histories = await _localFileService.GetEncryptedFile<List<FileViewModel>>("catalogs/histories");
        if (histories?.Count == 0)
            return NotFound(_help.NotFound("Histork filen"));

        var history = histories?.FirstOrDefault(x => x.Date!.Trim() == id.Trim());
        if (history == null)
            return NotFound(_help.NotFound("Histork filen"));

        return Ok(new ViewModel
        {
            Primary = history.Name,
            Secondary = history.Description
        });
    }

    // Download history file
    [HttpGet("history/download/by/{id}")]
    [Authorize(Roles = "DevelopTeam,ITGroup,UUGroup,UUAdmin")]
    public async Task<IActionResult> DownloadFile(string id)
    {
        var items = await _localFileService.GetEncryptedFile<List<FileViewModel>>("catalogs/histories");
        if (items?.Count == 0)
            return BadRequest(_help.Warning("File hittades inte."));

        var item = items?.FirstOrDefault(x => x.Date == id);
        if (item == null)
            return BadRequest(_help.Warning("File hittades inte."));

        byte[] downloadBytes = Encoding.UTF8.GetBytes(item.Download);
        return File(downloadBytes, "text/plain", $"History_{item?.Date}");
    }

    // Get moderators for develop mode login
    [HttpGet("develop/mode/{id}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetModerators([FromRoute] string id)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(id);
            if (!_cache.TryGetValue("auth_key", out var key) || !string.Equals(key?.ToString(), id))
            {
                _logger.LogWarning("Ett obehörigt inloggningsförsök upptäcktes");
                return Unauthorized();
            }

            var catalogModrators = await _localFileService.GetEncryptedFile<List<User>>("catalogs/moderators") ?? [];
            var moderators = catalogModrators.Select(s => new ViewModel
            {
                Id = s.Username, // 2026-12-17 13:51
                Primary = s.DisplayName,
                Secondary = s.Username
            });

            var catalogManagers = await _localFileService.GetEncryptedFile<List<User>>("catalogs/managers") ?? [];
            var managers = catalogManagers.Select(s => new ViewModel
            {
                Id = s.Username, // 2026-12-17 13:51
                Primary = s.DisplayName,
                Secondary = s.Office
            });

            // start: 2026-12-21 18:05
            _cache.TryGetValue("personal", out List<UserViewModel?>? collectionEmployees);
            List<ViewModel> employees = [];
            if (collectionEmployees?.Count > 0)
            {
                // Filter with Where so the cached list itself is not modified
                var excluded = managers.Select(s => s.Id)
                    .Concat(moderators.Select(s => s.Id))
                    .ToHashSet(StringComparer.OrdinalIgnoreCase);

                employees.AddRange(collectionEmployees
                    .Where(x => x != null && !excluded.Contains(x.Username))
                    .Select(s => new ViewModel
                    {
                        Id = s!.Username,
                        Primary = s.DisplayName,
                        Secondary = s.Office
                    }));
            }
            // end

            return Ok( new { moderators, managers, employees });
        }
        catch (Exception ex)
        {
            return BadRequest(await _help.Error(ex));
        }
    }
    #endregion

    #region POST
    [HttpPost("renew/saved")]
    [Authorize(Roles = "DevelopTeam,ITGroup,UUGroup,UUAdmin")]
    public async Task<IActionResult> RenewSavedEmployeesList()
    {
        try
        {
            await _localUserService.RenewUsersCachedList();
            await _dashboardService.CacheUsersByGroup();
            _localFileService.UpdateConfigFile("appconfig", "LastUpdatedDate", DateTime.Now.ToString("yyyy.MM.dd HH:mm:ss"));
            return Ok();
        }
        catch (Exception ex)
        {
            return BadRequest(await _help.Error(ex));
        }
    }

    [HttpPost("school")]
    [Authorize(Roles = "DevelopTeam,ITGroup,UUGroup,UUAdmin")]
    public async Task<IActionResult> PostSchool(School school)
    {
        string casheKey = "school_uppgrade";
        if (_lockService.TryStart(casheKey, out var waitTask))
        {
            try
            {
                var schools = await _localFileService.GetEncryptedFile<List<School>>("catalogs/schools");
                if (schools?.Count == 0)
                    schools = _localFileService.GetJsonFile<School>("schools");

                if (!schools!.Exists(x => x.Name!.Equals(school.Name, StringComparison.OrdinalIgnoreCase)
                    && x.Place!.Equals(school.Place, StringComparison.OrdinalIgnoreCase)))
                {
                    schools?.Add(school);
                    await _localFileService.EncryptToFile(schools, "catalogs/schools"); // 2026-12-22 14:45 - renamed (spelling)
                }
            }
            catch (Exception ex)
            {
                return BadRequest(await _help.Error(ex)); ;
            }
            finally
            {
                _lockService.Finish(casheKey);
            }
        }

        return Ok();
    }
    #endregion

    #region DELETE
    [HttpDelete("school/{name}")]
    [Authorize(Roles = "DevelopTeam,ITGroup,UUGroup,UUAdmin")]
    public async Task<IActionResult> DeleteSchool(string name)
    {
        string casheKey = "school_removing";
        if (_lockService.TryStart(casheKey, out var waitTask))
        {
            try
            {
                var schools = await _localFileService.GetEncryptedFile<List<School>>("catalogs/schools");
                schools = [.. schools!.Where(x => !string.Equals(x.Name!.Trim(), name.Trim(), StringComparison.OrdinalIgnoreCase))];
                await Task.Delay(1000);
                await _localFileService.EncryptToFile(schools, "catalogs/schools"); // 2026-12-22 14:45 - renamed (spelling)
            }
            catch (Exception ex)
            {
                return BadRequest(await _help.Error(ex)); ;
            }
            finally
            {
                _lockService.Finish(casheKey);
            }
        }

        return Ok();
    }

    [HttpDelete("history/{date}")]
    [Authorize(Roles = "DevelopTeam,ITGroup,UUGroup,UUAdmin")]
    public async Task<IActionResult> DeleteHistory(string date)
    {
        string casheKey = "history_removing";
        if (_lockService.TryStart(casheKey, out var waitTask))
        {
            try
            {
                var histories = await _localFileService.GetEncryptedFile<List<FileViewModel>>("catalogs/histories");
                histories ??= [];
                var history = histories.FirstOrDefault(x => x.Date!.Trim().Equals(date, StringComparison.OrdinalIgnoreCase));
                if (history != null)
                {
                    histories.Remove(history);
                    //histories?.RemoveAt(index);

                    await Task.Delay(1000);
                    await _localFileService.EncryptToFile(histories, "catalogs/histories"); // 2026-12-22 14:45 - renamed (spelling)
                }
            }
            catch (Exception ex)
            {
                return BadRequest(await _help.Error(ex)); ;
            }
            finally
            {
                _lockService.Finish(casheKey);
            }
        }

        return Ok();
    }

    [HttpDelete("statistics/{year}")]
    [Authorize(Roles = "DevelopTeam,ITGroup,UUGroup,UUAdmin")]
    public async Task<IActionResult> DeleteStatistics(string year)
    {
        string casheKey = "statistics_removing";
        if (_lockService.TryStart(casheKey, out var waitTask))
        {
            try
            {
                var statistics = await _localFileService.GetEncryptedFile<List<Statistics>>("catalogs/statistics");
                var statistcsToDelete = statistics.FirstOrDefault(x => x.Year.ToString().Equals(year, StringComparison.OrdinalIgnoreCase));
                if (statistcsToDelete != null)
                {
                    //statistics?.RemoveAt(index);
                    statistics.Remove(statistcsToDelete);
                    await Task.Delay(1000);
                    await _localFileService.EncryptToFile(statistics, "catalogs/statistics"); // 2026-12-22 14:45 - renamed (spelling)
                }
            }
            catch (Exception ex)
            {
                return BadRequest(await _help.Error(ex)); ;
            }
            finally
            {
                _lockService.Finish(casheKey);
            }
        }

        return Ok();
    }
    #endregion

    #region Private methods
    private bool IsUserInRole(string role)
    {
        var rolesClaim = _credentials.GetClaim("roles");
        if (string.IsNullOrEmpty(rolesClaim))
            return false;
        var roles = rolesClaim.Split(',').Select(s => s.Trim());
        return roles.Contains(role, StringComparer.OrdinalIgnoreCase);
    }

    public async Task<List<ViewModel>> SchoolsFromFile()
    {
        // Guard against a missing/unreadable catalogs/schools file — 2026-09-02 13:17
        var schools = (await _localFileService.GetEncryptedFile<List<School>>("catalogs/schools"))?.Select(s => new ViewModel
        {
            Id = s.Name,
            Primary = s.Name,
            Secondary = s.Place
        }).ToList() ?? [];

        return schools;
    }
    #endregion
}
