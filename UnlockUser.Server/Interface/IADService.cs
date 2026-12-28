using System.DirectoryServices;
using System.DirectoryServices.AccountManagement;

namespace UnlockUser.Server.Interface;

public interface IADService
{
    // start: Reflect invalid and missing user results in the service contract.
    UserPrincipalExtension? FindUser(string? name);
    UserPrincipalExtension FindUserByEmail(string email);

    bool AccessValidation(string? name, string? password);
    string LoginCheck(string? name, string? password = null);
    bool UserIsLocked(string name);
    bool MembershipCheck(UserPrincipalExtension? user, string? groupName);
    // end: Reflect invalid and missing user results in the service contract - 2026-12-07

    List<string> GetUserGroups(UserPrincipalExtension user);

    DirectorySearcher GetMembers(string? groupName);
    Task<List<User>> GetUsersByGroupNameFilteredByUserPermissions(string group, string? username = null, List<string>? managers = null);
    Task<Dictionary<string, List<User>>> GetEmployeesByGroupName();
    List<User> GetStudents(); // 2026-12-22 16:10
    void UpdateStudentEmail(string username, string email, string authUsername, string authPassword); // 2026-12-23 12:20, 2026-12-23 14:10 - credentials
    List<string> GetSecurityGroupMembers(string? groupName);
    List<Manager> GetUserManagers(User user);
    string ManageSecurityGroupMembership(string username, string groupName,
        string action = "add", string? authUsername = null, string? authPassword = null); // 2026-12-23 20:10 - authUsername, authPassword
    string UpdateUserAttribute(string username, string attribute, string? value, string authUsername, string authPassword, string? container = null); // 2026-12-23 20:30, 2026-12-28 10:40 - container
    string UnlockLockedUser(string username, string authUsername, string authPassword); // 2026-12-23 21:00
    string SetUsername(GoogleUserModel? user = null, string? email = null);

    PrincipalContext GetContext();
    void ResetPassword(UserFormModel model, bool uuGroup = false);
    string UnlockUser(string username);
    DirectorySearcher? UpdatedProperties(DirectorySearcher? result); // 2026-12-22 14:45 - renamed (spelling)
    User? GetUserParams(ResultPropertyCollection? props);
    bool CheckManager(string jobTitle);

    #region Obsolete
    [Obsolete]
    List<User> GetUsers(DirectorySearcher result, string groupName);
    #endregion
}
