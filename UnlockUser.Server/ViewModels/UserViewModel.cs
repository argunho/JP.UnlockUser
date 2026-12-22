using System.Text;

namespace UnlockUser.Server.ViewModels;

public class UserViewModel : User
{
    public int PasswordLength { get; set; } = 8;
    public string? Group { get; set; }
    public string? Primary => DisplayName;
    public string? Secondary => GetSecondary();
    public string? SecondaryKey => Office;
    public bool IsModerator => Permissions != null && Permissions?.Groups?.Count > 0;

    public UserViewModel(User user)
    {
        if (user != null)
        {
            Username = user?.Username;
            DisplayName = GetDisplayName(user!.DisplayName!); // 2026-12-22 14:45 - renamed (spelling)
            IdentityNumber = user?.IdentityNumber;
            Email = user?.Email;
            Manager = user?.Manager;
            Department = user?.Department;
            Office = user?.Office;
            Division = user?.Division;
            Title = user?.Title;
            ElectedRepresentative = user!.ElectedRepresentative;
            LastLoginTime = user?.LastLoginTime;
            Expires = user?.Expires;
            IsLocked = user!.IsLocked || false;
            Permissions = user?.Permissions;
        }
    }

    private string GetSecondary()
    {
        var username = new StringBuilder();
        if (!string.IsNullOrEmpty(Username))
            username.Append($"{Username},\t");
        username.Append(Email);
        if(!string.IsNullOrEmpty(Office) || !string.IsNullOrEmpty(Department))
        {
            username.Append(" | <span class=\"secondary-span\">");
            if (!string.IsNullOrEmpty(Office))
                username.Append(Office);
            if(!string.IsNullOrEmpty(Department) && !string.Equals(Office, Department, StringComparison.OrdinalIgnoreCase))
            {
                username.Append($" | {Department}");
            }
            username.Append("</span>");
        }

        return username.ToString();
    }

    private string? GetDisplayName(string displayName) // 2026-12-22 14:45 - renamed (spelling)
    {
        if (string.Equals(Username, "unlockUser", StringComparison.OrdinalIgnoreCase))
            return "Unlock User";

        return displayName;
    }
}