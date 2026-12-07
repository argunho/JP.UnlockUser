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
    public string? ManagerUsername { get; set; } // 2026-12-07 - SamAccountName, used to validate the manager's password
    public string? ManagerDivision { get; set; } // 2026-12-07 - offices the manager can choose belong to this division

    public DateTime Date { get; set; } = DateTime.Now;

    // null = waiting, true = approved, false = rejected
    public bool? Approved { get; set; }
    public DateTime? DecisionDate { get; set; }
    public string? CaseNumber { get; set; }

    // start: 2026-12-07 - decision per group and wrong password counter
    public List<string> ApprovedGroups { get; set; } = [];
    public List<string> RejectedGroups { get; set; } = [];
    public int FailedAttempts { get; set; }
    // end

    // start: 2026-12-07 - scope chosen by the manager: Personal (all employees and/or offices), Studenter (schools)
    public bool ApprovedAllEmployees { get; set; }
    public List<string> ApprovedOffices { get; set; } = [];
    public List<string> ApprovedSchools { get; set; } = [];
    // end

    // start: 2026-12-07 - IT has added the approved permissions
    public DateTime? GrantedDate { get; set; }
    public string? GrantedBy { get; set; }
    // end
}
// end
