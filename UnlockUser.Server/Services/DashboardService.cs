using Google.Apis.Admin.Directory.directory_v1.Data;
using Microsoft.Extensions.Caching.Memory;
using System.Runtime.CompilerServices;

namespace UnlockUser.Server.Services;

public class DashboardService(
        ILocalFileService localFileService,
        IConfiguration config,
        IADService provider,
        IMemoryCache memoryCache,
        IGoogleService googleService,
        ICredentialsService credentialsService,
        IRefreshLockService lockService,
        ILogger<DashboardService> logger
    )
{
    private readonly ILocalFileService _localFileService = localFileService;
    private readonly IConfiguration _config = config;
    private readonly IADService _provider = provider;
    private readonly IMemoryCache _cache = memoryCache;
    private readonly IGoogleService _googleService = googleService;
    private readonly ICredentialsService _credentials = credentialsService;
    private readonly IRefreshLockService _lockService = lockService;
    private readonly ILogger<DashboardService> _logger = logger;

    public async Task CacheUsersByGroup()
    {
        try
        {
            var students = await _googleService.GetStudentsFromGoogleApi() ?? [];
            if (students.Count > 0)
            {
                var cacheKey = "studenter";
                _cache.Set(cacheKey, students, new MemoryCacheEntryOptions
                {
                    SlidingExpiration = TimeSpan.FromHours(15), // Cache for 15 hours, removes after this time if it is not used
                    AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(18) // Cache for 18 hours, removes after this time even if it is used
                });
            }

            var employeesByGroup = await _provider.GetEmployesByGroupName();
            var moderators = await _localFileService.GetEncryptedFile<List<UserViewModel>>("catalogs/moderators") ?? [];
            foreach (var (group, employees) in employeesByGroup)
            {
                var cacheKey = group.ToLowerInvariant();
                var users = employees
                    .Select(employee => new UserViewModel(employee)
                    {
                        Permissions = moderators.FirstOrDefault(x => x.Username == employee.Username)?.Permissions ?? null,
                        Group = group,
                        PasswordLength = 12
                    })
                    .ToList();

                _cache.Set(cacheKey, users, new MemoryCacheEntryOptions
                {
                    SlidingExpiration = TimeSpan.FromHours(15), // Cache for 15 hours, removes after this time if it is not used
                    AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(18) // Cache for 18 hours, removes after this time even if it is used
                });
            }

            _logger.LogTrace("Gruppdata har cachats. Tid: {time}.", DateTime.Now.ToString("G"));
        }
        catch (Exception ex)
        {
            _logger.LogError($"DashboardService. Failed to cache users by group. Error: {ex.Message}");
        }
    }

    public async Task GetCachedGroupsUsers()
    {
        _cache.TryGetValue("studenter", out List<UserViewModel?>? students);
        _cache.TryGetValue("politiker", out List<UserViewModel?>? politiker);
        _cache.TryGetValue("personal", out List<UserViewModel?>? personal);

        if (students == null || politiker == null || personal == null)
        {
            // start: 2026-12-02
            const string lockKey = "cache-groups"; // same key for start and finish
            if (_lockService.TryStart(lockKey, out var waitTask))
            {
                try
                {
                    await CacheUsersByGroup();
                }
                catch (Exception ex)
                {
                    _logger.LogError($"DashboardService. Failed to cache users by group for user with permissions. Error: {ex.Message}");
                }
                finally
                {
                    _lockService.Finish(lockKey);
                }
            }
            else
                await waitTask; // another request is already caching, wait for it instead of returning empty
            // end
        }
    }

    public async Task StoreUsersByGroup(string? username = null, List<string>? groups = null)
    {
        _logger.LogTrace("Starting asynchronous dashboard data setup.");

        // Session users calims data
        (username, groups) = GetClaimGroupUsername(username, groups);
        if (string.IsNullOrEmpty(username))
            return;

        if (_lockService.TryStart(username, out var waitTask))
        {
            try
            {
                // Lopp of all employees groups
                foreach (var group in groups ?? [])
                {
                    // If the user is not a member of the support group and not a member of the current password management group, continue
                    if (!groups!.Contains(group, StringComparer.OrdinalIgnoreCase))
                        continue;

                    var cacheKey = group?.ToLower();
                    var groupCacheKey = $"{cacheKey}:{username.ToLower()}";
                    _cache.TryGetValue(groupCacheKey!, out List<UserViewModel?>? cachedGroupMembers);
                    if (cachedGroupMembers?.Count > 0)
                        continue;

                    var (alternativeParams, isStudents) = await GetParams(group!, username, false);
                    _cache.TryGetValue(cacheKey!, out List<UserViewModel?>? cachedUsers);

                    cachedGroupMembers = await _cache.GetOrCreateAsync(groupCacheKey, async entry =>
                    {
                        entry.SlidingExpiration = TimeSpan.FromHours(1); // Cache for 1 hours, removes after this time if it is not used
                        entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(2); // Cache for 2 hours, removes after this time even if it is used

                        // If group are Students
                        if (isStudents)
                        {
                            cachedUsers ??= await _googleService.GetStudentsFromGoogleApi() ?? [];

                            // start: Restrict student results to the user's permitted schools.
                            return cachedUsers.Where(x => !string.IsNullOrEmpty(x.Office)
                                && alternativeParams.Any(p => x.Office!.StartsWith(p, StringComparison.OrdinalIgnoreCase))).ToList();
                            // end: Restrict student results to the user's permitted schools - 2026-12-07
                        }
                        else if (cachedUsers != null && cachedUsers.Count > 0)
                        {
                            var moderators = await _localFileService.GetEncryptedFile<List<UserViewModel>>("catalogs/moderators") ?? [];
                            var mu = moderators.Select(m => m.Username).ToList();

                            List<UserViewModel> sorted = [.. cachedUsers
                            .OfType<UserViewModel>()
                            .Where(employee => employee.Manager is { } manager
                                && alternativeParams.Any(parameter => manager.Contains(parameter, StringComparison.OrdinalIgnoreCase))
                                && !mu.Contains(employee.Username, StringComparer.OrdinalIgnoreCase))];

                            var permissions = moderators.FirstOrDefault(x => string.Equals(x.Username, username, StringComparison.OrdinalIgnoreCase))?.Permissions;
                            var pe = permissions?.Employees ?? [];
                            var sortedUsernames = sorted.Select(s => s.Username).ToList();
                            foreach (var user in cachedUsers)
                            {
                                if (sortedUsernames.Contains(user!.Username, StringComparer.OrdinalIgnoreCase))
                                    continue;
                                else if (pe.Count > 0 && pe.Contains(user.Username!, StringComparer.OrdinalIgnoreCase))
                                {
                                    sorted.Add(user);
                                    continue;
                                }
                            }

                            if (string.Equals(group, "Personal", StringComparison.OrdinalIgnoreCase))
                            {
                                var po = permissions?.Offices ?? [];
                                var users = cachedUsers.OfType<UserViewModel>().Where(empl => po.Contains(empl.Office!, StringComparer.OrdinalIgnoreCase)
                                                    && !mu.Contains(empl.Username, StringComparer.OrdinalIgnoreCase)).ToList();

                                var uniqueUsers = users.Where(u => !sorted.Any(s => s.Username!.Equals(u.Username, StringComparison.OrdinalIgnoreCase))).ToList();

                                if (uniqueUsers.Count > 0)
                                    sorted.AddRange(uniqueUsers);
                            }
                            else
                            {
                                var pp = permissions?.Politicians ?? [];
                                var users = cachedUsers.OfType<UserViewModel>().Where(empl => pp.Contains(empl.Username!, StringComparer.OrdinalIgnoreCase)).ToList();

                                var uniqueUsers = users.Where(u => !sorted.Any(s => s.Username!.Equals(u.Username, StringComparison.OrdinalIgnoreCase))).ToList();

                                if (uniqueUsers.Count > 0)
                                    sorted.AddRange(uniqueUsers);
                            }

                            cachedUsers = sorted!;
                        }
                        else
                        {
                            var employees = await _provider.GetUsersByGroupNameFilteredByUserPermissions(group, username, alternativeParams);

                            // Users model to view
                            cachedUsers = [.. employees?.Select(s => new UserViewModel(s))!];
                            _ = cachedUsers?.ConvertAll(x => x!.Group = group).ToList();
                            _ = cachedUsers?.ConvertAll(x => x!.PasswordLength = 12).ToList();
                        }

                        return cachedUsers;
                    });


                    _logger.LogTrace("Gruppdata har laddats ner. Group: {group}. Tid: {time}.", group, DateTime.Now.ToString("G"));
                }

                await AddManagerEmployees(username); // 2026-12-17 16:06

                _logger.LogTrace("Dashboard data setup completed.");
            }
            catch (Exception ex)
            {
                _logger.LogError($"DashboardService. Failed to set up dashboard data. Error: {ex.Message}");
            }
            finally
            {
                _lockService.Finish(username);
            }
        }
        // start: Wait for an existing dashboard refresh instead of immediately continuing with stale/missing cache.
        else
        {
            await waitTask;
        }
        // end: Wait for an existing dashboard refresh instead of immediately continuing with stale/missing cache - 2026-12-14
    }

    // start: 2026-12-17 16:06
    // Adds the manager's own employees to the manager's lists, also when the manager has no groups
    private async Task AddManagerEmployees(string username)
    {
        var managers = await _localFileService.GetEncryptedFile<List<Manager>>("catalogs/managers") ?? [];
        if (!managers.Any(x => string.Equals(x.Username, username, StringComparison.OrdinalIgnoreCase)))
            return;

        await GetCachedGroupsUsers(); // Fills the shared lists if they are not cached yet

        string[] groups = ["personal", "politiker"];
        foreach (var group in groups)
        {
            var own = (_cache.Get<List<UserViewModel>>(group) ?? [])
                .Where(x => x.Manager?.StartsWith($"CN={username},", StringComparison.OrdinalIgnoreCase) == true);

            // A new list is stored, the shared list must not be changed
            var key = $"{group}:{username.ToLower()}";
            List<UserViewModel> users = [.. (_cache.Get<List<UserViewModel>>(key) ?? [])
                .Concat(own)
                .DistinctBy(x => x.Username, StringComparer.OrdinalIgnoreCase)];

            _cache.Set(key, users, new MemoryCacheEntryOptions
            {
                SlidingExpiration = TimeSpan.FromHours(1),
                AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(2)
            });
        }
    }
    // end

    public async Task<List<UserViewModel>> GetStoredUsersGroup(string group, string? username = null)
    {
        username ??= _credentials.GetClaim("username");
        bool isLoading = _lockService.IsLocked(username!);
        if (isLoading)
            await Task.WhenAny(_lockService.GetWaitTask(username!), Task.Delay(3000));

        if (string.Equals(group, "Overview", StringComparison.OrdinalIgnoreCase))
        // start: 2026-12-17 16:06
        {
            // Only users with open or limited access see everyone, others see only their own lists
            if (_credentials.GetClaim("openAccess") != null || _credentials.GetClaim("limitedAccess") != null)
                return GetGroupsCachedUsers();

            string[] ownGroups = ["personal", "politiker", "studenter"];
            return [.. ownGroups
                .SelectMany(g => _cache.Get<List<UserViewModel>>($"{g}:{username?.ToLower()}") ?? [])
                .DistinctBy(x => x.Username, StringComparer.OrdinalIgnoreCase)];
        }
        // end

        var openAccess = _credentials.GetClaim("openAccess") != null;
        var cacheKey = (openAccess || string.IsNullOrEmpty(username)) ? group.ToLower() : $"{group.ToLower()}:{username?.ToLower()}";

        if (_cache.TryGetValue(cacheKey, out List<UserViewModel>? cachedGroups))
            return cachedGroups ?? [];

        return [];
    }

    public async Task RemoveStoredByUsername(string? username = null, List<string>? groups = null)
    {
        // Session users calims data
        (username, groups) = GetClaimGroupUsername(username, groups);
        if (string.IsNullOrEmpty(username))
            return;

        // start: 2026-12-17 16:17
        // The manager's own lists exist even when the manager has no groups
        string[] managerGroups = ["personal", "politiker"];
        foreach (var group in (groups ?? []).Union(managerGroups, StringComparer.OrdinalIgnoreCase))
        // end
        {
            var cacheKey = group?.ToLower();
            var groupCacheKey = $"{cacheKey}:{username.ToLower()}";
            _cache.Remove(groupCacheKey); // 2026-11-24 10:30 - always remove, an empty cached list must also be renewed (GetOrCreateAsync would return it as is)
        }
    }

    public async Task<(List<string>, bool)> GetParams(string group, string username, bool access = false)
    {

        // Saved employees who have permission to manage employee passwords
        var moderators = await _localFileService.GetEncryptedFile<List<UserViewModel>>("catalogs/moderators") ?? [];

        // Currentsession user permissions
        var sessionUserPermissions = moderators.FirstOrDefault(x => x.Username == username)?.Permissions;

        // Parameters used to filter employees
        List<string>? alternativeParams = [];

        // Verify whether the current password management group is the student group
        bool isStudents = string.Equals(group, "Students", StringComparison.OrdinalIgnoreCase)
            || string.Equals(group, "studenter", StringComparison.OrdinalIgnoreCase);

        // If the user is not a member of the support group set limited params
        // start: Handle missing permission records without null dereferences.
        if (!access)
        {
            if (isStudents)
                alternativeParams = sessionUserPermissions?.Schools ?? [];
            else if (string.Equals(group, "Politiker", StringComparison.OrdinalIgnoreCase))
                alternativeParams = sessionUserPermissions?.Politicians ?? [];
            else
                alternativeParams = sessionUserPermissions?.Managers ?? [];
        }
        // end: Handle missing permission records without null dereferences - 2026-12-07

        return (alternativeParams, isStudents);
    }

    public List<UserViewModel> GetGroupsCachedUsers()
    {
        var groupModels = new List<UserViewModel>();

        List<string?> groups = [.. _config.
                   GetSection("Groups")
                   .Get<List<GroupModel>>()?
                   .Select(s => s.Name)!
                   .Where(x => !string.IsNullOrWhiteSpace(x))
                   .Cast<string>()!
         ];

        foreach (var group in groups)
        {
            if (_cache.TryGetValue(group!.ToLower(), out List<UserViewModel>? cached))
            {
                groupModels.AddRange(cached!);
            }
        }

        return groupModels;
    }

    public async Task UpdateApprovedEmployees(string? username, List<string> newApproved)
    {
        if (string.IsNullOrEmpty(username) || newApproved?.Count == 0)
            return;

        var lockKey = "approved-change";
        if (_lockService.TryStart(lockKey, out var waitTask))
        {
            try
            {
                var moderators = await _localFileService.GetEncryptedFile<List<Models.User>>("catalogs/moderators") ?? [];
                var permissions = moderators.FirstOrDefault(x => string.Equals(x.Username, username, StringComparison.OrdinalIgnoreCase))?.Permissions;
                HashSet<string> approved = permissions != null ? [.. (permissions?.Employees ?? [])] : [];

                foreach (var emp in newApproved)
                {
                    approved.Add(emp);
                }

                foreach (var moderator in moderators)
                {
                    if (string.Equals(moderator.Username, username, StringComparison.OrdinalIgnoreCase))
                    {
                        moderator.Permissions?.Employees = [.. approved];
                    }
                }

                await _localFileService.EncrypteToFile(moderators, "catalogs/approved-employees");

            }
            catch (Exception ex)
            {
                _logger.LogError($"DashboardService. Failed to update approved-employees. Error: {ex.Message}");
                throw new Exception(ex.Message);
            }
            finally
            {
                _lockService.Finish(lockKey);
            }
        }
    }

    public (string?, List<string>?) GetClaimGroupUsername(string? username = null, List<string>? groups = null)
    {
        // Session users calims data
        if (string.IsNullOrEmpty(username))
        {
            var claims = _credentials.GetClaims(["username", "permissions", "roles"]);
            if (claims == null)
            {
                _logger.LogWarning("No claims available from credentials; aborting StoreUsersByGroup.");
                return (null, []);
            }
            claims.TryGetValue("username", out username);
            groups ??= claims!.TryGetValue("permissions", out string? permissions) ? [.. permissions.Split(',', StringSplitOptions.RemoveEmptyEntries)] : []; // 2026-12-17 16:06
        }

        return (username, groups ?? []);
    }
}