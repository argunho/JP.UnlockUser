using Newtonsoft.Json;
using System.ComponentModel.DataAnnotations;

namespace UnlockUser.Server.FormModels;

public class CaseTrailFormModel
{
    [Required]
    public string? Action { get; set; }
    public bool Invisible { get; set; }
    public bool Close { get; set; }
}
