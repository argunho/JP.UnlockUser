// start: 2026-12-21 22:16
namespace UnlockUser.Server.Extensions;

public static class ConfigurationExtension
{
    // Reads the "PermissionsGroups" section: key = AD security group (Permission), value = group name (Name).
    // Replaces the removed "Groups" list section. Sorted by name so the order does not depend on the AD group names.
    public static List<GroupModel> GetPermissionGroups(this IConfiguration config)
    {
        var section = config.GetSection("PermissionsGroups").Get<Dictionary<string, string>>() ?? [];

        return [.. section
            .Where(x => !string.IsNullOrWhiteSpace(x.Value))
            .Select(x => new GroupModel { Name = x.Value.Trim(), Permission = x.Key })
            .OrderBy(x => x.Name, StringComparer.OrdinalIgnoreCase)];
    }
}
// end
