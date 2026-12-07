namespace UnlockUser.Server.ViewModels;

public class CaseViewModel
{
    public string? Id { get; set; }
    public string? Primary { get; set; }
    public string? Secondary { get; set; }
    public string? Hidden { get; set; }
    public bool? HasActions { get; set; }
    public int OlderThan { get; set; }
    public string? AccessRequestId { get; set; } // 2026-12-07 - access request case, opens the grant page
    public List<CaseViewModel> Values { get; set; } = [];
}
