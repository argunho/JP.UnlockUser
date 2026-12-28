using Microsoft.Extensions.Caching.Memory;
using System.Diagnostics;
using System.DirectoryServices;
using System.DirectoryServices.AccountManagement;

namespace UnlockUser.Server.IServices;

public class ADService(
    IHttpContextAccessor httpContextAccessor,
    ILocalFileService localFileService,
    IHelp helpService,
    IMemoryCache cache,
    IConfiguration config
    ) : IADService // Help class inherit an interface and this class is a provider to use interface methods into another controller
{

    private readonly IHttpContextAccessor _httpContextAccessor = httpContextAccessor;
    private readonly ILocalFileService _localFileService = localFileService;
    private readonly IHelp _helpService = helpService;
    private readonly IMemoryCache _cache = cache;
    private readonly IConfiguration _config = config;

    private readonly string _domain = config["ADParams:Domain"] ?? "";
    private readonly string _container = config["AdParams:Container"] ?? "";

    #region Find user   
    // Method to get a user with extension parameters from Active Dericotry
    // start: Reject empty identities before building an LDAP filter.
    public UserPrincipalExtension? FindUser(string? name)
    {
        if (string.IsNullOrWhiteSpace(name))
            return null;

        return UserPrincipalExtension.FindByIdentity(GetContext()!, name);
    }
    // end: Reject empty identities before building an LDAP filter - 2026-12-07

    public UserPrincipalExtension FindUserByEmail(string email)
    {
        using var userTemplate = new UserPrincipalExtension(GetContext())
        {
            EmailAddress = email
        };

        using var searcher = new PrincipalSearcher(userTemplate);
        return searcher.FindOne() as UserPrincipalExtension;
    }
    #endregion

    #region Validation
    // Method to authenticate a user
    public bool AccessValidation(string? name, string? password = null)
        => string.IsNullOrEmpty(LoginCheck(name, password));

    public string LoginCheck(string? name, string? password = null)
    {
        if (string.IsNullOrWhiteSpace(name) || string.IsNullOrEmpty(password))
            return "Felaktigt användarnamn eller lösenord.";

        using var context = GetContext()!;
        using var user = UserPrincipalExtension.FindByIdentity(context, name);
        if (user == null)
            return "Felaktigt användarnamn eller lösenord.";

        if (user.Enabled == false)
            return "Kontot är inaktiverat i Active Directory.";

        if (user.IsAccountLockedOut())
            return "Kontot är låst. Kontakta supporten för att låsa upp det.";

        if (user.AccountExpirationDate is DateTime accountExpiration && accountExpiration <= DateTime.Now)
            return "Kontot har gått ut.";

        //if (user.PasswordExpirationDate is DateTime passwordExpiration && passwordExpiration <= DateTime.Now)
        //    return "Lösenordet har gått ut.";

        return context.ValidateCredentials(name, password)
            ? string.Empty
            : "Felaktigt användarnamn eller lösenord.";
    }

    public bool UserIsLocked(string name)
    {

        using var context = GetContext()!;
        using var user = UserPrincipalExtension.FindByIdentity(context, name);
        return user.IsAccountLockedOut();
    }

    // Check user's membership in a specific group in which members have access  to change student password
    // start: Accept nullable user results from FindUser.
    public bool MembershipCheck(UserPrincipalExtension? user, string? groupName)
    {
        if (user == null)
            return false;

        List<Principal> groups = user.GetAuthorizationGroups().ToList();

        return groups.Find(x => x.Name == groupName) != null;
    }
    // end: Accept nullable user results from FindUser - 2026-12-07
    #endregion

    #region Get groups
    // Check user's membership in a specific group in which members have access  to change student password 
    public List<string>? GetUserGroups(UserPrincipalExtension? user)
    {
        if (user == null) // User does not exist.
            return [];

        List<Principal> groups = [.. user.GetAuthorizationGroups()];
        groups ??= [];

        return [.. groups.Select(s => s.Name)];
    }
    #endregion

    #region Get users/members
    // Get members list
    public DirectorySearcher GetMembers(string groupName)
    {
        using DirectoryEntry entry = new($"LDAP://OU={groupName},OU=Users,OU=Kommun,DC=alvesta,DC=local");
        using DirectorySearcher search = new(entry);
        search.PropertiesToLoad.Add("memberOf");
        entry.Close();
        return search;
    }

    // Get users by group name filtered by user permissions
    public async Task<List<User>> GetUsersByGroupNameFilteredByUserPermissions(string group, string? username = null, List<string>? alternativeParams = null)
    {
        List<User> employees = [];
        _cache.TryGetValue(group, out List<User>? users);
        if (employees == null)
        {
            var employeesByGroup = await GetEmployeesByGroupName();
            if (employeesByGroup.Count > 0)
            {
                foreach (var groupName in employeesByGroup.Keys)
                {
                    var cacheKey = groupName.ToLower();
                    _cache.Set(cacheKey, employeesByGroup[groupName], new MemoryCacheEntryOptions
                    {
                        SlidingExpiration = TimeSpan.FromHours(15), // Cache for 15 hours, removes after this time if it is not used
                        AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(18) // Cache for 18 hours, removes after this time even if it is used
                    });
                }

                employees = group?.ToLower() switch
                {
                    "politiker" => employeesByGroup["politiker"],
                    "personal" => employeesByGroup["personal"],
                    _ => []
                };
            }
        }

        // Saved employees who have permission to manage employee passwords
        var moderators = await _localFileService.GetEncryptedFile<List<UserViewModel>>("catalogs/moderators") ?? [];
        var permissions = moderators.FirstOrDefault(x => string.Equals(x.Username, username, StringComparison.OrdinalIgnoreCase))?.Permissions;
        var pe = permissions?.Employees ?? [];
        var po = permissions?.Offices ?? [];

        bool isEmployee = group.Equals("personal", StringComparison.OrdinalIgnoreCase);
        bool isPolitician = group.Equals("politiker", StringComparison.OrdinalIgnoreCase);
        foreach (var user in users)
        {
            var moderator = moderators.FirstOrDefault(x => string.Equals(x.Username, user.Username, StringComparison.OrdinalIgnoreCase));
            if (moderator != null)
                user.Permissions = moderator.Permissions;

            if (alternativeParams == null || alternativeParams?.Count == 0)
                employees?.Add(user!);
            else if (isEmployee && !employees!.Exists(x => x.Username == user.Username!))
            {
                if (po.Count > 0 && po.Contains(user.Office!, StringComparer.OrdinalIgnoreCase)
                    && !string.Equals(moderator!.Username, user.Username!, StringComparison.OrdinalIgnoreCase))
                {
                    employees.Add(user);
                    continue;
                }
                else if (pe.Count > 0 && pe.Contains(user.Username!, StringComparer.OrdinalIgnoreCase))
                {
                    employees.Add(user);
                    continue;
                }
                else if (moderator != null)
                    continue;

                if (user.Manager == null)
                    continue;
                var m = user.Manager.Trim();

                // ensure there's enough length for a start index of 3
                if (m.Length <= 3)
                    continue;
                var comma = m.IndexOf(',');

                // ensure comma exists and is after the start index
                if (comma <= 3)
                    continue;

                var part = m.Substring(3, comma - 3);
                //(alternativeParams!.Contains(user.Manager!.Trim()?[3..user.Manager.IndexOf(',')], StringComparer.OrdinalIgnoreCase)
                if (alternativeParams!.Contains(part, StringComparer.OrdinalIgnoreCase))
                {
                    employees.Add(user);
                }
            }
            else if (isPolitician && alternativeParams!.Contains(user.Username, StringComparer.OrdinalIgnoreCase))
                employees.Add(user);
        }


        return employees;
    }

    // Get users by group name
    public async Task<Dictionary<string, List<User>>> GetEmployeesByGroupName()
    {
        Dictionary<string, List<User>> users = new()
        {
            { "politiker", [] },
            { "personal", [] }
        };

        using DirectoryEntry entry = new($"LDAP://OU=Employees,OU=Users,OU=Kommun,DC=alvesta,DC=local");
        using DirectorySearcher search = new(entry);
        search.Filter = $"(&(objectClass=User))";

        if (search == null)
            return users;

        DirectorySearcher? res = UpdatedProperties(search); // 2026-12-22 14:45 - renamed (spelling)
        res.PropertiesToLoad.Add("memberOf");

        res.PageSize = 1000;
        res.SizeLimit = 0;


        // Get all users by search group parameters
        foreach (SearchResult? result in res.FindAll().OfType<SearchResult>())
        {
            ResultPropertyCollection? props = result.Properties!;
            var user = GetUserParams(props);
            if (user == null)
                continue;
            var properties = props["memberOf"].OfType<string>() ?? [];

            if (user.ElectedRepresentative)
                users["politiker"].Add(user);
            else
                users["personal"].Add(user);
        }

        entry.Close();

        return users;
    }

    // start: 2026-12-22 16:10
    // All students from OU=Students, with extensionAttribute1 (IdentityNumber), used by the AD/Google comparison
    public List<User> GetStudents()
    {
        List<User> students = [];

        using DirectoryEntry entry = new($"LDAP://OU=Students,OU=Users,OU=Kommun,DC=alvesta,DC=local");
        using DirectorySearcher search = new(entry);
        search.Filter = "(&(objectClass=User))";
        UpdatedProperties(search);
        search.PageSize = 1000;
        search.SizeLimit = 0;

        foreach (SearchResult result in search.FindAll().OfType<SearchResult>())
        {
            var props = result.Properties;
            var user = GetUserParams(props);
            if (user == null)
                continue;

            user.IdentityNumber = props.Contains("extensionAttribute1") ? props["extensionAttribute1"][0]?.ToString() : null;
            user.Email = props.Contains("extensionAttribute9") ? props["extensionAttribute9"][0]?.ToString() : null; // 2026-12-23 12:05 - extensionAttribute9 (as Email in UserPrincipalExtension), compared with EduCloud
            students.Add(user);
        }

        entry.Close();
        return students;
    }
    // end

    // Get memebrs from security group
    public List<string> GetSecurityGroupMembers(string? groupName)
    {
        using GroupPrincipal group = GroupPrincipal.FindByIdentity(GetContext(), IdentityType.SamAccountName, groupName);
        List<string> members = [.. group.GetMembers(true).Where(x => x.SamAccountName?.Length > 6).Select(s => s.SamAccountName)];
        return members ?? [];
    }

    // Get all employee's managers
    public List<Manager> GetUserManagers(User user)
    {
        DirectorySearcher? search = new(GetContext().Name);
        string? userManager = user.Manager;
        if (string.IsNullOrEmpty(userManager))
            return [];

        List<Manager> managers = [];
        while (managers?.Count < 3 && user.Title != "Kommunchef")
        {
            try
            {
                search.Filter = String.Format("distinguishedName={0}", userManager);
                search = UpdatedProperties(search); // 2026-12-22 14:45 - renamed (spelling)
                ResultPropertyCollection? properties = search.FindOne().Properties;

                if (properties != null)
                {
                    User? manager = GetUserParams(properties);
                    if (manager == null)
                        break;
                    else if (managers.Exists(m => m.DisplayName == manager.DisplayName && m.Username == manager.Username))
                        break;
                    else if (!string.IsNullOrEmpty(manager.Manager) && manager?.Manager != userManager)
                    {
                        managers.Add(new Manager
                        {
                            Username = manager!.Username,
                            DisplayName = manager.DisplayName,
                            Division = manager.Division,
                            Default = true
                        });

                        userManager = manager.Manager;
                        continue;
                    }
                }
                break;
            }
            catch (Exception ex)
            {
                Debug.WriteLine(ex.Message);
            }
        }

        return managers ?? [];
    }
    #endregion

    #region Actions
    // Context to build a connection to local host
    public PrincipalContext GetContext()
        => new(ContextType.Domain, _domain, _container);

    public DirectorySearcher? UpdatedProperties(DirectorySearcher? result) // 2026-12-22 14:45 - renamed (spelling)
    {
        if (result == null)
            return result;

        result?.PropertiesToLoad.Add("cn");
        result?.PropertiesToLoad.Add("displayName");
        result?.PropertiesToLoad.Add("userPrincipalName");
        result?.PropertiesToLoad.Add("physicalDeliveryOfficeName");
        result?.PropertiesToLoad.Add("division");
        result?.PropertiesToLoad.Add("manager");
        result?.PropertiesToLoad.Add("department");
        result?.PropertiesToLoad.Add("title");
        result?.PropertiesToLoad.Add("extensionAttribute1");
        result?.PropertiesToLoad.Add("extensionAttribute7");
        result?.PropertiesToLoad.Add("extensionAttribute9");
        result?.PropertiesToLoad.Add("extensionAttribute10");
        result?.PropertiesToLoad.Add("accountExpires");
        result?.PropertiesToLoad.Add("lockoutTime");
        return result;
    }

    public User? GetUserParams(ResultPropertyCollection? props)
    {
        var isLocked = false;
        if (props == null)
            return null;

        if (props.Contains("lockoutTime") && int.TryParse(props["lockoutTime"]?[0]?.ToString(), out int number))
            isLocked = number >= 1;

        string title = props.Contains("title") ? props["title"][0]?.ToString() : "";

        DateTime expires = DateTime.MinValue;
        try
        {
            if (props.Contains("accountExpires"))
            {
                var raw = props["accountExpires"][0]?.ToString();
                if (long.TryParse(raw, out long fileTime))
                {
                    // AD uses 0 or 0x7FFFFFFFFFFFFFFF to indicate 'never'
                    if (fileTime == 0L || fileTime == 9223372036854775807L)
                    {
                        expires = DateTime.MaxValue;
                    }
                    else
                    {
                        expires = DateTime.FromFileTimeUtc(fileTime).ToLocalTime();
                    }
                }
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine(ex.Message);
        }

        bool ElectedRepresentative = false;
        if (props.Contains("extensionAttribute7"))
        {
            ElectedRepresentative = (props["extensionAttribute7"][0]?.ToString() ?? "").Contains("Förtroendevald", StringComparison.OrdinalIgnoreCase);
        }


        return new User
        {
            Username = props["cn"][0].ToString(),
            DisplayName = props.Contains("displayName") ? props["displayName"][0]?.ToString() : "",
            Email = props.Contains("userPrincipalName") ? props["userPrincipalName"][0]?.ToString() : "",
            Manager = props.Contains("manager") ? props["manager"][0]?.ToString() : "",
            Office = props.Contains("physicalDeliveryOfficeName") ? props["physicalDeliveryOfficeName"][0]?.ToString() : "",
            Division = props.Contains("division") ? props["division"][0]?.ToString() : "",
            Department = props.Contains("department") ? props["department"][0]?.ToString() : "",
            Expires = expires,
            Title = title,
            ElectedRepresentative = ElectedRepresentative,
            IsLocked = isLocked
        };
    }

    public bool CheckManager(string jobTitle) =>
        jobTitle.Contains("chef", StringComparison.CurrentCultureIgnoreCase) || jobTitle.ToLower().Contains("rektor", StringComparison.CurrentCultureIgnoreCase);

    public string SetUsername(GoogleUserModel? user = null, string? email = null)
    {
        var organization = user?.Organizations != null ? user.Organizations?.FirstOrDefault() : null;
        var username = organization != null ? user!.ExternalIds?.FirstOrDefault()?.Value : null;

        if (string.IsNullOrEmpty(username) || !_helpService.CheckUsername(username))
        {
            email ??= !string.IsNullOrEmpty(user.PrimaryEmail) ? user.PrimaryEmail : "";
            var adUser = FindUserByEmail(email);
            username = adUser?.SamAccountName;
        }
        return username!;
    }
    #endregion

    #region Security actions
    // Method to reset user password
    public void ResetPassword(UserFormModel model, bool uuGroup = false)
    {
        string authUsername = _config["ADParams:AuthUsername"] ?? ""; // 2026-12-21 21:51
        string authPassword = _config["ADParams:AuthPassword"] ?? "";

        using var context = uuGroup ? GetSecureContext(authUsername, authPassword) : PContextSessionAccess(); // 2026-12-22 14:45 - renamed (spelling)
        using AuthenticablePrincipal user = UserPrincipal.FindByIdentity(context, model.Username);
        user.SetPassword(model.Password);
        user.Dispose();
    }

    // Method to unlock user
    public string UnlockUser(string username)
    {
        using var context = PContextSessionAccess(); // 2026-12-22 14:45 - renamed (spelling)
        using AuthenticablePrincipal user = UserPrincipal.FindByIdentity(context, username);
        if (user == null)
            return $"Användaren {username} hittades inte."; // User not found

        try
        {
            if (user.IsAccountLockedOut())
                user.UnlockAccount();
            else
                return $"Användarkontot {username} är redan aktiv.";// The process is cancelled! The user's account is not locked!

            user.Save();
            return string.Empty;
        }
        catch (Exception ex)
        {
            return ex.Message;
        }
    }

    public string ManageSecurityGroupMembership(
        string username,
        string groupName,
        string action = "add",
        string? authUsername = null, // 2026-12-23 20:10 - the logged in user's own credentials (Settings "Lägg till i grupp")
        string? authPassword = null) // 2026-12-23 20:10
    {

        if (string.IsNullOrWhiteSpace(username))
            throw new ArgumentException("Username cannot be empty.", nameof(username));
        if (string.IsNullOrWhiteSpace(groupName))
            throw new ArgumentException("Group name cannot be empty.", nameof(groupName));

        bool addToGroup = string.Equals(action, "add", StringComparison.OrdinalIgnoreCase);
        bool removeFromGroup = string.Equals(action, "remove", StringComparison.OrdinalIgnoreCase);
        if (!addToGroup && !removeFromGroup)
            throw new ArgumentException("Invalid action.Allowed values are 'add' and 'remove'.");

        // start: 2026-12-23 20:10 - the service account only when no credentials are passed
        if (string.IsNullOrEmpty(authUsername) || string.IsNullOrEmpty(authPassword))
        {
            authUsername = _config["ADParams:AuthUsername"];
            authPassword = _config["ADParams:AuthPassword"];
        }
        // end
        using var context = GetSecureContext(authUsername, authPassword);
        using var user = UserPrincipal.FindByIdentity(
                            context,
                            IdentityType.SamAccountName,
                            username) ?? throw new InvalidOperationException($"User '{username}' was not found.");
        using var group = GroupPrincipal.FindByIdentity(
                    context,
                    IdentityType.SamAccountName,
                    groupName) ?? throw new InvalidOperationException($"Group '{groupName}' was not found.");

        var isMember = group.Members.Contains(user);
        if (addToGroup)
        {
            if (isMember)
                return $"User '{username}' is already a member of '{groupName}'.";

            group.Members.Add(user);
            group.Save();
            return $"User '{username}' was added to '{groupName}'.";
        }

        if (!isMember)
            return $"User '{username}' is not a member of '{groupName}'.";

        group.Members.Remove(user);
        group.Save();
        return $"User '{username}' was removed from '{groupName}'.";
    }
    #endregion

    // start: 2026-12-23 12:20
    // Writes extensionAttribute9 (Email in UserPrincipalExtension) with the service account from ADParams
    public void UpdateStudentEmail(string username, string email, string authUsername, string authPassword) // 2026-12-23 14:10 - AD credentials from the request, no hardcoded values
    {
        using var context = GetSecureContext(authUsername, authPassword);
        using var user = UserPrincipalExtension.FindByIdentity(context, username)
            ?? throw new InvalidOperationException($"User '{username}' was not found.");
        //if (email.Equals("", StringComparison.OrdinalIgnoreCase))
        user.Email = email;
        user.Mail = email;
        user.Save();
    }
    // end

    // start: 2026-12-23 20:30
    // Settings "Ändra attribut": writes one attribute of the user with the given credentials, an empty value clears it
    public string UpdateUserAttribute(string username, string attribute, string? value, string authUsername, string authPassword, string? container = null) // 2026-12-28 10:40 - container
    {
        if (string.IsNullOrWhiteSpace(username))
            throw new ArgumentException("Username cannot be empty.", nameof(username));
        if (string.IsNullOrWhiteSpace(attribute))
            throw new ArgumentException("Attribute cannot be empty.", nameof(attribute));

        using var context = GetSecureContext(authUsername, authPassword, container); // 2026-12-28 10:40 - search only in the given OU
        using var user = UserPrincipal.FindByIdentity(context, IdentityType.SamAccountName, username)
            ?? throw new InvalidOperationException($"User '{username}' was not found{(string.IsNullOrWhiteSpace(container) ? "" : $" in '{container}'")}."); // 2026-12-28 10:40

        using var entry = (DirectoryEntry)user.GetUnderlyingObject();
        if (string.IsNullOrWhiteSpace(value))
            entry.Properties[attribute].Clear();
        else
            entry.Properties[attribute].Value = value.Trim();
        entry.CommitChanges();

        return string.IsNullOrWhiteSpace(value)
            ? $"'{attribute}' was cleared for '{username}'."
            : $"'{attribute}' was updated for '{username}'.";
    }
    // end

    // start: 2026-12-23 21:00
    // Develop "unlock": checks the account and unlocks it only if it is locked, with the given credentials
    public string UnlockLockedUser(string username, string authUsername, string authPassword)
    {
        if (string.IsNullOrWhiteSpace(username))
            throw new ArgumentException("Username cannot be empty.", nameof(username));

        using var context = GetSecureContext(authUsername, authPassword);
        using var user = UserPrincipal.FindByIdentity(context, IdentityType.SamAccountName, username)
            ?? throw new InvalidOperationException($"User '{username}' was not found.");

        if (!user.IsAccountLockedOut())
            return $"User '{username}' is not locked.";

        user.UnlockAccount();
        user.Save();
        return $"User '{username}' was unlocked.";
    }
    // end

    #region Helpers
    // Context to build a connection with credentials to local host
    // start: Validate session credentials before decrypting the stored password.
    private PrincipalContext PContextSessionAccess() // 2026-12-22 14:45 - renamed (spelling)
    {
        var session = _httpContextAccessor.HttpContext?.Session
            ?? throw new InvalidOperationException("The current HTTP session is unavailable.");
        var username = session.GetString("adminUsername");
        var protectedPassword = session.Get("adminPassword");

        if (string.IsNullOrWhiteSpace(username) || protectedPassword is not { Length: > 0 })
            throw new UnauthorizedAccessException("Session credentials are missing or expired. Please sign in again.");

        string password = DpapiProtector.Unprotect(protectedPassword);
        return GetSecureContext(username, password);
    }
    // end: Validate session credentials before decrypting the stored password - 2026-12-07

    // start: Instance context access must read the configured domain and container fields.
    private PrincipalContext GetSecureContext(
        string authUsername,
        string authPassword,
        string? container = null) // 2026-12-28 10:40 - optional OU, e.g. "Kommun" or "OU=Kommun" (the domain part is added)
    {
        if (string.IsNullOrWhiteSpace(_domain))
            throw new ArgumentException("Domain cannot be empty.", nameof(_domain));
        if (string.IsNullOrWhiteSpace(_container))
            throw new ArgumentException("Container name cannot be empty.", nameof(_container));

        // start: 2026-12-28 10:40 - the given OU must stay inside the configured domain container
        var path = _container;
        if (!string.IsNullOrWhiteSpace(container))
        {
            path = container.Trim().TrimEnd(',');
            if (!path.Contains('=')) // 2026-12-28 10:50 - only the OU name, e.g. "Kommun"
                path = $"OU={path}";
            if (!path.EndsWith(_container, StringComparison.OrdinalIgnoreCase))
                path = $"{path},{_container}";
        }
        // end

        return new PrincipalContext(
            ContextType.Domain,
            _domain,
            path, // 2026-12-28 10:40
            authUsername,
            authPassword);
    }
    // end: Instance context access must read the configured domain and container fields. - 2026-12-21
    #endregion

    #region Obsolete
    // Return a list of found users
    [Obsolete]
    public List<User> GetUsers(DirectorySearcher? result, string? groupName)
    {
        result = UpdatedProperties(result); // 2026-12-22 14:45 - renamed (spelling)
        List<User> users = [];

        List<SearchResult> list = [.. result.FindAll().OfType<SearchResult>()];
        if (groupName != "Studenter" && list != null)
        {
            list = list.Where(x => x.Properties["memberOf"].OfType<string>()
                .Any(x => groupName == "Politiker" ? x.Contains("Ciceron-Assistentanvändare") : !x.Contains("Ciceron-Assistentanvändare"))).ToList();
        }

        if (list.Count == 0) return users;

        foreach (SearchResult res in list)
            users.Add(GetUserParams(res.Properties));

        return users;
    }
    #endregion
}
