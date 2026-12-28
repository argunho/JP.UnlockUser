// start: 2026-12-23 20:10, 2026-12-23 20:30 - Remove, UserAttributeFormModel
using System.ComponentModel.DataAnnotations;

namespace UnlockUser.Server.FormModels;

// Settings "Lägg till i grupp": the member is added to the AD group with the logged in user's own credentials
public class GroupMemberFormModel
{
    [Required]
    public string? GroupName { get; set; }

    [Required]
    public string? Member { get; set; }

    [Required]
    public string? Username { get; set; }

    [Required]
    public string? Password { get; set; }

    public bool Remove { get; set; } // true = remove the member from the group, false = add
}

// Settings "Ändra attribut": sets one AD attribute of an employee with the logged in user's own credentials
public class UserAttributeFormModel
{
    [Required]
    public string? Member { get; set; }

    [Required]
    public string? Attribute { get; set; }

    public string? Value { get; set; } // empty = the attribute is cleared

    public string? Container { get; set; } // 2026-12-28 10:40 - OU to search the user in, e.g. "Kommun"; empty = Kommun (2026-12-28 10:50)

    [Required]
    public string? Username { get; set; }

    [Required]
    public string? Password { get; set; }
}

// start: 2026-12-23 21:00
// Develop "unlock": unlocks the member if the account is locked, with the logged in user's own credentials
public class UserUnlockFormModel
{
    [Required]
    public string? Member { get; set; }

    [Required]
    public string? Username { get; set; }

    [Required]
    public string? Password { get; set; }
}
// end
// end
