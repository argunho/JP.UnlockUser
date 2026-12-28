using System.ComponentModel.DataAnnotations;

namespace UnlockUser.Server.FormModels;

public class SendEmailFormModel
{
    [Required]
    public string? Subject { get; set; }

    [Required]
    public string? Message { get; set; }

    public string? Group { get; set; }

    public List<string> CopyTo { get; set; } = [];

    public List<string> Emails { get; set; } = []; // 2026-12-28 14:15 - Urval: the chosen receivers (CopyTo stays the copy for a group)
}
