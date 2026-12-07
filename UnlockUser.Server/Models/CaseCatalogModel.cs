namespace UnlockUser.Server.Models;

public class CaseCatalogModel
{
    public string? Username { get; set; }
    public List<string> Employees { get; set; } = [];

    public string? Title{ get; set; }
    public string? Text { get; set; }
    public DateTime Date { get; set; } = DateTime.Now;
    public string? AccessRequestId { get; set; } // 2026-12-07 - case created from an approved access request
}
