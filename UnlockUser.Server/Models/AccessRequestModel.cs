// start: 2026-12-07
namespace UnlockUser.Server.Models;

// Access request sent by a user without permissions, waits for the manager's decision
public class AccessRequestModel
{
    public string? Id { get; set; }
    // start: 2026-12-07 - list of requested groups instead of one group
    public List<string> Groups { get; set; } = [];

    [Newtonsoft.Json.JsonIgnore]
    [System.Text.Json.Serialization.JsonIgnore]
    public string GroupsText => string.Join(", ", Groups);
    // end

    // Requester
    public string? Username { get; set; }
    public string? DisplayName { get; set; }
    public string? Email { get; set; }
    public string? Office { get; set; }
    public string? Department { get; set; }

    // Manager
    public string? ManagerName { get; set; }
    public string? ManagerEmail { get; set; }

    public DateTime Date { get; set; } = DateTime.Now;

    // null = waiting, true = approved, false = rejected
    public bool? Approved { get; set; }
    public DateTime? DecisionDate { get; set; }
    public string? CaseNumber { get; set; }
}
// end
