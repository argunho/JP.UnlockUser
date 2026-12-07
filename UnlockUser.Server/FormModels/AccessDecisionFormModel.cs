// start: 2026-12-07
namespace UnlockUser.Server.FormModels;

// Manager's decision: groups not in ApprovedGroups are rejected.
// Password is required when at least one group is approved.
public class AccessDecisionFormModel
{
    public List<string> ApprovedGroups { get; set; } = [];
    public string? Password { get; set; }

    // start: 2026-12-07 - scope of the approved permissions
    // Personal: all the manager's employees and/or a list of offices
    public bool AllEmployees { get; set; }
    public List<string> Offices { get; set; } = [];
    // Studenter: chosen schools
    public List<string> Schools { get; set; } = [];
    // end
}
// end
