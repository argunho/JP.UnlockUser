using Newtonsoft.Json;
using Newtonsoft.Json.Serialization;
using System.ComponentModel.DataAnnotations;

namespace UnlockUser.Server.FormModels;

public class CaseTrailFormModel
{
    [JsonProperty("action")]
    [Required]
    public string? Action { get; set; }

    [JsonProperty("actionInvisibleForCaller")]
    public bool Invisible { get; set; }

    public bool Close { get; set; }
}
