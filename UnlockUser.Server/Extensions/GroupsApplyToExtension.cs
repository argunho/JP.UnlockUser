// start: 2026-12-23 17:10
namespace UnlockUser.Server.Extensions;

// One rule for the permissions a user can apply for (or a manager can apply for on the user's behalf):
// Personal for everyone, Studenter only for the education divisions.
// Used by AuthenticationController (GroupsApplyTo claim for Unauthorized) and AccessController (manager's form).
public static class GroupsApplyToExtension
{
    private static readonly string[] StudentDivisions = ["Utbildningsförvaltningen", "Arbete och Lärande"];

    public static List<string> GroupsApplyTo(string? division)
    {
        List<string> groups = ["Personal"];
        if (StudentDivisions.Contains(division?.Trim(), StringComparer.OrdinalIgnoreCase))
            groups.Add("Studenter");
        return groups;
    }
}
// end
