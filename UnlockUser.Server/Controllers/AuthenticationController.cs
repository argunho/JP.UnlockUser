using Microsoft.AspNetCore.Authorization; // 2026-09-08
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Distributed;
using Microsoft.Extensions.Caching.Memory;
using Newtonsoft.Json;
using System.Globalization;
using System.Net;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;

namespace UnlockUser.Server.Controllers;

[Route("api/[controller]")]
[ApiController]
public class AuthenticationController(IADService provider, IConfiguration config, IHttpContextAccessor contextAccessor, IDistributedCache distributedCache,
    IMemoryCache memoryCache, IHelpService helpService, ICredentialsService credentials, ILocalFileService localFileService,
    DashboardService dashboardService, ILogger<AuthenticationController> logger) : ControllerBase
{
    private readonly IADService _provider = provider; // Implementation of interface, all interface functions are used and are called from the file => ActiveDerictory/Repository/ActiveProviderRepository.cs
    private readonly IConfiguration _config = config; // Implementation of configuration file => ActiveDerictory/appsettings.json
    private readonly ISession? _session = contextAccessor.HttpContext!.Session;
    private readonly IDistributedCache _distributedCache = distributedCache;
    private readonly IMemoryCache _cache = memoryCache;
    private readonly IHelpService _helpService = helpService;
    private readonly ICredentialsService _credentials = credentials;
    private readonly ILocalFileService _localFileService = localFileService;
    private readonly DashboardService _dashboardService = dashboardService;
    private readonly ILogger<AuthenticationController> _logger = logger;

    #region POST   
    // start: 2026-10-19
    [HttpPost]
    public async Task<IActionResult> Login([FromBody] LoginViewModel model)
        => await LoginCore(model, false);

    [HttpPost("develop/mode/{key}")]
    public async Task<IActionResult> LoginDevelopMode(string key, LoginViewModel model)
    {
        var cd = DateTime.Now;
        var culture = CultureInfo.GetCultureInfo("sv-SE");
        // start: 2026-10-19
        if (_cache.TryGetValue("auth_key", out var cachedKey) && string.Equals(cachedKey?.ToString(), key))
        {
            var result = await LoginCore(model, true);
            // One-time link: drop the key once a token has been issued
            if (result is OkObjectResult { Value: AuthViewModel })
                _cache.Remove("auth_key");
            return result;
        }
        // end

        string pcName = "Unknown";
        string ipAddress = "Unknown";

        var msg = new StringBuilder();
        try
        {
            ipAddress = HttpContext.Connection.RemoteIpAddress?.ToString()!;
            if (string.IsNullOrEmpty(ipAddress))
            {
                var ipHeader = HttpContext.Request.Headers["X-Forwarded-For"].FirstOrDefault();
                ipAddress = ipHeader!.Split(',').First().Trim();

                msg.Append($"IpAddress: {ipAddress}.");
            }

            if (IPAddress.TryParse(ipAddress, out var addr))
            {
                pcName = (await Dns.GetHostEntryAsync(addr))
                    .HostName
                    .Split('.', StringSplitOptions.RemoveEmptyEntries)
                    .FirstOrDefault() ?? pcName;


                msg.Append($"Computer name: {pcName}.");
            }

        }
        catch { }


        _logger.LogWarning($"Ett obehörigt inloggningsförsök upptäcktes. {msg.ToString()} Date: {cd.ToString("g")}.");

        return Ok(_helpService.Warning("Åtkomst nekad! Behörighet saknas."));
    }

    // start: 2026-09-08
    // Lets a Developer temporarily view the app as another moderator, to check that
    // moderator's permissions. Roles claim is left empty so role-gated endpoints
    // (adding moderators, editing permissions, etc.) stay out of reach, and the
    // "Impersonating" claim is used by UserController to block password changes.

    //[HttpPost("login-as/kc-group")]
    [HttpPost("login-as/{username}")]
    [Authorize(Roles = "ITGroup,DevelopTeam,UUGroup,UUAdmin")]
    public async Task<IActionResult> LoginAs(string? username = null)
    {
        try
        {
            bool kcGroupLogin = string.IsNullOrEmpty(username);
            username ??= _credentials.GetClaim("username");
            var moderators = await _localFileService.GetEncryptedFile<List<User>>("catalogs/moderators");
            var targetModerator = moderators?.FirstOrDefault(x => x.Username != null && x.Username.Equals(username, StringComparison.OrdinalIgnoreCase));
            if (targetModerator == null && !kcGroupLogin) // 2026-09-24
                return NotFound(_helpService.NotFound("Användaren"));

            var suppUsername = _credentials.GetClaim("username");
            var suppGroupName = _credentials.GetClaim("permissions")?
                .Split(',', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault()?.ToLower() ?? "moderator";

            // Stash the support agent's own token/permissions so ResetLoginAs can restore them
            var authHeader = HttpContext.Request.Headers.Authorization.ToString();
            var suppToken = authHeader.StartsWith("Bearer ") ? authHeader["Bearer ".Length..] : authHeader;

            _session!.SetString("suppToken", suppToken);
            _session!.SetString("suppGroupName", suppGroupName);
            _session!.SetString("suppPermissions", _session!.GetString("permissions") ?? "");

            var permissionGroups = _config.GetPermissionGroups(); // 2026-12-21 22:16
            var groups = string.Join(",", permissionGroups.Select(x => x.Name));

            // start: 2026-09-24
            // KC group login has no target moderator record: take the profile fields from the caller's own claims
            _session!.SetString("permissions", JsonConvert.SerializeObject(kcGroupLogin ? new PermissionsModel() : targetModerator?.Permissions ?? new PermissionsModel()));

            string roles = kcGroupLogin ? "KCGroup,Impersonating" : "Moderator,Impersonating";

            List<string>? permissions = kcGroupLogin ? [] : targetModerator!.Permissions?.Groups;
            List<Claim> claims = [];
            claims.Add(new("Email", (kcGroupLogin ? _credentials.GetClaim("email") : targetModerator!.Email) ?? ""));
            claims.Add(new("DisplayName", kcGroupLogin ? "Kontaktcenter" : targetModerator!.DisplayName ?? targetModerator.Username!));
            claims.Add(new("Username", username!));
            claims.Add(new("Manager", (kcGroupLogin ? _credentials.GetClaim("manager") : targetModerator!.Manager) ?? ""));
            claims.Add(new("Office", (kcGroupLogin ? _credentials.GetClaim("office") : targetModerator!.Office) ?? ""));
            claims.Add(new("Department", (kcGroupLogin ? _credentials.GetClaim("department") : targetModerator!.Department) ?? ""));
            // end
            claims.Add(new("Groups", groups));
            claims.Add(new("Permissions", string.Join(',', permissions ?? [])));
            claims.Add(new("Roles", roles));
            claims.Add(new("Impersonating", suppUsername ?? ""));

            if (kcGroupLogin)
                claims.Add(new("LimitedAccess", "ok"));

            // start: 2026-09-24
            // KCGroup needs a real role claim in the JWT, otherwise [Authorize(Roles = "...KCGroup")] endpoints return 403
            var authModel = ConfigureAuthModel(claims, [.. roles.Split(',')], permissions?.FirstOrDefault()!);
            // end

            _logger.LogInformation("Utvecklare {developer} loggade in som {username} vid: {time}.", suppUsername, username, DateTime.Now.ToString("g"));

            return Ok(authModel);
        }
        catch (Exception ex)
        {
            _logger.LogError("LoginAs misslyckades. Fel: {error}", ex.Message);
            return BadRequest(await _helpService.Error(ex));
        }
    }

    [HttpPost("reset-login-as")]
    [Authorize]
    public async Task<IActionResult> ResetLoginAs()
    {
        try
        {
            var impersonating = _credentials.GetClaim("impersonating");
            if (string.IsNullOrEmpty(impersonating))
                return Ok(_helpService.Warning("Du granskar inte en annan användares behörigheter."));

            var suppToken = _session!.GetString("suppToken");
            if (string.IsNullOrEmpty(suppToken))
                return Ok(_helpService.Warning("Utvecklarsessionen kunde inte återställas."));

            var authModel = new AuthViewModel
            {
                Token = suppToken,
                GroupName = _session!.GetString("suppGroupName") ?? "support"
            };

            _session!.SetString("permissions", _session!.GetString("suppPermissions") ?? "");
            _session!.Remove("suppToken");
            _session!.Remove("suppGroupName");
            _session!.Remove("suppPermissions");

            _logger.LogInformation("Utvecklare {moderator} återgick från granskningsläge vid: {time}.", impersonating, DateTime.Now.ToString("g"));

            return Ok(authModel);
        }
        catch (Exception ex)
        {
            _logger.LogError("ResetLoginAs misslyckades. Fel: {error}", ex.Message);
            return BadRequest(await _helpService.Error(ex));
        }
    }
    // end

    [HttpPost("check/login")]
    [Authorize(Roles = "ITGroup,DevelopTeam,Moderator,UUGroup,UUAdmin")]
    public async Task<IActionResult> CheckLogin([FromBody] LoginViewModel model)
    {
        try
        {
            // Validate username and password
            var loginError = _provider.LoginCheck(model?.Username, model?.Password);

            if (!string.IsNullOrEmpty(loginError))
                return Ok(_helpService.Warning(loginError));

            return Ok("Inloggning lyckades.");
        }
        catch (Exception ex)
        {
            return BadRequest(await _helpService.Error(ex));
        }
    }
    #endregion

    #region Delete
    [HttpDelete("logout")]
    public async Task<IActionResult> Logout()
    {
        try
        {
            var _session = HttpContext.Session;
            _session.Remove("HashedCredential");
            _session.Remove("LoginAttempt");
            _session.Remove("LoginBlockTime");
            _session.Remove("collection");
            _session.Remove("adminPassword");
            _session.Remove("adminUsername");
            _session.Remove("permisions");

            var authHeader = HttpContext.Request.Headers.Authorization.ToString();
            if (string.IsNullOrEmpty(authHeader) || !authHeader.StartsWith("Bearer "))
                return Ok(_helpService.Warning("Token saknas"));

            var token = authHeader.Replace("Bearer ", "").Trim();

            var tokenKey = $"tokens:{token}:deactivated";
            await _distributedCache.SetStringAsync(tokenKey, " ", new DistributedCacheEntryOptions
            {
                AbsoluteExpiration = DateTimeOffset.UtcNow
            });

            _session.Clear();
        }
        catch (Exception ex)
        {
            return BadRequest(await _helpService.Error(ex));
        }

        return Ok();
    }

    [HttpDelete("logout/develop/mode")]
    [Authorize(Roles = "DevelopTeam,UUAdmin")]
    public async Task<IActionResult> LogoutDevelopMode()
    {
        try
        {
            //var cd = DateTime.Now;
            //var culture = CultureInfo.GetCultureInfo("sv-SE");
            //if (DateTime.TryParseExact(date,"g",culture,DateTimeStyles.None,out var d)){}

            string hashedKey = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
            _cache.Set("auth_key", hashedKey,
                new MemoryCacheEntryOptions
                {
                    SlidingExpiration = TimeSpan.FromMinutes(5),
                    AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(10)
                });

            await Logout();

            return Ok($"login/develop/mode/{hashedKey}");
        }
        catch (Exception ex)
        {
            return BadRequest(await _helpService.Error(ex));
        }
    }
    #endregion

    #region Helpers
    // Shared login flow. developMode is only passed by LoginDevelopMode (never bound from the request),
    // so the public endpoint can't be used to sign in as another user via ModeratorUsername.
    private async Task<IActionResult> LoginCore(LoginViewModel model, bool developMode)
    // end
    {
        // Forms filled out incorrectly
        if (!ModelState.IsValid)
            return Ok(_helpService.Warning());

        try
        {
            var validation = Validation(model);
            if (validation != null)
                return Ok(validation);

            // start: 2026-10-19
            // Credentials above belong to the developer; switch to the selected moderator only in develop mode
            // and only for members of the developer group. model.Username stays the developer's, so the
            // session credentials (adminUsername/adminPassword) still match each other.
            string? impersonating = null;
            // start: 2026-12-17 14:00
            // KC login has no target user: the developer keeps their own profile but gets only the KC role
            bool kcLogin = developMode && string.Equals(model.LoginAs, "kc", StringComparison.OrdinalIgnoreCase);
            if (developMode && (kcLogin || !string.IsNullOrEmpty(model.Impersonating)))
            {
                var developer = _provider.FindUser(model.Username);
                if (developer == null 
                    || !_provider.GetUserGroups(developer).Contains("APP-UnlockUser-Admin", StringComparer.OrdinalIgnoreCase))
                    return Ok(_helpService.Warning("Åtkomst nekad! Behörighet saknas."));

                impersonating = developer.Name;
            }

            var authorizedUser = _provider.FindUser(!string.IsNullOrEmpty(impersonating) && !kcLogin ? model.Impersonating! : model.Username!); // 2026-12-17 14:00
            // end

            if (authorizedUser == null)
                return NotFound(_helpService.NotFound("Användaren"));

            List<Claim> claims = AuthClaims(authorizedUser, kcLogin);
            bool hasAccess = false;

            var userGroups = _provider.GetUserGroups(authorizedUser);
            HashSet<string> roles = [];
            HashSet<string> groups = [];

            bool isUnathorized = false;

            if (kcLogin)
            {
                // start: 2026-12-17 14:00
                // The Impersonating role blocks password changes and unlocking (policy NotImpersonating)
                roles.Add("KCGroup");
                roles.Add("Impersonating");
                claims.Add(new("LimitedAccess", "ok"));
                hasAccess = true;
            }
            else
            {
                var rolesByGroup = _config.GetSection("RolesByGroup").Get<Dictionary<string, string>>() ?? [];
                var accesses = _config.GetSection("Access").Get<Dictionary<string, string>>() ?? [];
                foreach (var role in rolesByGroup)
                {
                    if (userGroups.Contains(role.Key, StringComparer.OrdinalIgnoreCase))
                    {
                        roles.Add(role.Value);
                        if (accesses.TryGetValue(role.Value, out string? access))
                        {
                            claims.Add(new(access, "ok"));
                            hasAccess = true;
                        }
                    }
                }

                // start: 2026-12-23 15:00
                // Must run before the "Roles" claim is written, so the client also sees IsManager.
                // Runs for both blocks below: authorized users and users without app groups (Unauthorized)
                if (!roles.Contains("IsManager", StringComparer.OrdinalIgnoreCase))
                {
                    var managers = await _localFileService.GetEncryptedFile<List<User>>("catalogs/managers");
                    var currentManager = managers?.FirstOrDefault(x => x.Username != null && x.Username.Equals(authorizedUser?.Name!.ToString(), StringComparison.OrdinalIgnoreCase));
                    if (currentManager != null)
                        roles.Add("IsManager");
                }
                // end

                if (roles.Count == 0) // || roles.All(r => r.Equals("IsManager", StringComparison.OrdinalIgnoreCase))) // 2026-12-23 15:20 - a manager without app groups stays Unauthorized but keeps IsManager
                {
                    roles.Add("Unauthorized");
                    isUnathorized = true;
                }
            }

            if(developMode && roles.Contains("DevelopTeam", StringComparer.OrdinalIgnoreCase))
                return Ok(_helpService.Warning("Åtkomst nekad! Behörighet saknas."));

            AuthViewModel? authModel;
            claims.Add(new("Roles", string.Join(",", roles)));

            if (!isUnathorized)
            {
                if (!kcLogin)
                {
                    var permissionsGroups = _config.GetSection("PermissionsGroups").Get<Dictionary<string, string>>() ?? [];
                    foreach (var group in permissionsGroups)
                    {
                        if (userGroups.Contains(group.Key, StringComparer.OrdinalIgnoreCase))
                        {
                            groups.Add(group.Value);
                        }
                    }

                    var permissions = _config.GetSection("PermissionsByRoles").Get<Dictionary<string, string>>() ?? [];
                    foreach (var p in permissions)
                    {
                        if (roles.Contains(p.Key, StringComparer.OrdinalIgnoreCase))
                        {
                            foreach(var g in p.Value.Split(",").ToList())
                            {
                                groups.Add(g);
                            }
                        }
                    }
                }

                // Get employees lis by user permissions groups 
                if (hasAccess)
                    await _dashboardService.GetCachedGroupsUsers();
                else
                    await _dashboardService.StoreUsersByGroup(authorizedUser?.Name!.ToString(), [.. groups]);

                // Save hashed credentials in session to validate user on other requests
                if (_session != null)
                {
                    byte[] protectedPassword = DpapiProtector.Protect(model.Password!);
                    _session.Set("adminPassword", protectedPassword);
                    _session.SetString("adminUsername", model.Username);
                }

                claims.Add(new("Permissions", string.Join(',', groups)));
                authModel = ConfigureAuthModel(claims, [.. roles], groups.OrderBy(x => x)?.FirstOrDefault());
            } 
            else
            {
                List<string> groupsApplyTo = ["Personal"];
                string? division = authorizedUser.Division?.ToString();
                if(string.Equals(division, "Utbildningsförvaltningen", StringComparison.OrdinalIgnoreCase)
                    || string.Equals(division, "Arbete och Lärande", StringComparison.OrdinalIgnoreCase)){
                    groupsApplyTo.Add("Studenter");
                }
                claims.Add(new ( "GroupsApplyTo",  string.Join(",", groupsApplyTo )));
                authModel = ConfigureAuthModel(claims, [.. roles], "None");
            }           

            _logger.LogInformation("Autentisering utförd vid: {time}. User: {username}. Department: {department}. Office: {office}.",
            DateTime.Now.ToString("g"), model.Username, authorizedUser!.Department, authorizedUser.Office);

            // If the logged user is found, create Jwt Token to get all other information and to get access to other functions
            return Ok(authModel);
        }
        catch (Exception ex)
        {
            _logger.LogError("Autentisering misslyckades. Fel: {error}", ex.Message);
            return BadRequest(await _helpService.Error(ex));
        }
    }

    private List<Claim> AuthClaims(UserPrincipalExtension user, bool impersonating)
    {
        List<Claim> claims = [];
        claims.Add(new("Email", user.EmailAddress));
        claims.Add(new("Username", user.Name!));
        claims.Add(new("Manager", user.Manager));
        claims.Add(new("Office", user.Office));
        claims.Add(new("Department", user.Department));
        claims.Add(new("DisplayName", impersonating ? "Kontaktcenter" : user.DisplayName)); // 2026-12-17 14:00

        return claims;
    }

    private object? Validation(LoginViewModel model)
    {
        try
        {
            int loginAttempt = _session?.GetInt32("LoginAttempt") ?? 0;
            var timeLeft = ProtectAccount(loginAttempt);
            if (!string.IsNullOrEmpty(timeLeft))
                return new { timeLeft };

            // Validate username and password
            var loginError = _provider.LoginCheck(model?.Username, model?.Password);

            // Incorrect username, password, or an account that cannot sign in
            if (!string.IsNullOrEmpty(loginError))
            {
                // If the user tried to put in a wrong password, save this like +1 a wrong attempt and the max is 4 attempts
                _session?.SetInt32("LoginAttempt", loginAttempt += 1);
                _logger.LogWarning("Varning: Försök att logga in med felaktiga uppgifter eller ett konto som inte kan logga in. Användarnamn: {username}. Tid: {time}", model?.Username, DateTime.Now.ToString("g"));
                return _helpService.Warning($"{loginError} {4 - loginAttempt} försök kvar.");
            }

        }
        catch (Exception ex)
        {
            throw new Exception(ex.Message);
        }

        _session?.Remove("LoginAttempt");
        _session?.Remove("LoginBlockTime");

        return null;
    }

    // Protection against account blocking after several unsuccessful attempts to authenticate
    private string? ProtectAccount(int attempt)
    {
        var blockTime = _session?.GetString("LoginBlockTime") ?? null;
        if (attempt >= 3)
        {
            blockTime = DateTime.Now.ToString();
            _session?.SetString("LoginBlockTime", blockTime);
            _session?.SetInt32("LoginAttempt", 0);
        }

        // Check if the user is blocked from further attempts to enter incorrect data
        // Unclock time after 4 incorrect passwords

        if (blockTime == null)
            return null;

        DateTime blockTimeStamp = Convert.ToDateTime(blockTime);
        var timeLeftTicks = DateTime.Now.Ticks - blockTimeStamp.AddMinutes(30).Ticks;

        if (timeLeftTicks > 0) return null;

        var timeLeft = new DateTime(Math.Abs(timeLeftTicks));

        return timeLeft.ToString("T");
    }

    private AuthViewModel? ConfigureAuthModel(List<Claim> claims, List<string> roles, string? group = null)
    {
        var jwtToken = JsonConvert.SerializeObject(_credentials.GenerateJwtToken(
         claims,
             _config["JwtSettings:Key"]!,
             [.. roles.Distinct()],
             false)
         );

        var authModel = JsonConvert.DeserializeObject<AuthViewModel>(jwtToken);
        authModel?.GroupName = (string.IsNullOrEmpty(group) ? "overview" : group).ToLower();

        return authModel;
    }
    #endregion
}