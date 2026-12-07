// start: 2026-12-07
using System.ComponentModel.DataAnnotations;

namespace UnlockUser.Server.FormModels;

public class AccessRequestFormModel
{
    // start: 2026-12-07 - list of requested groups instead of one group
    [Required]
    public List<string> Groups { get; set; } = [];
    // end
}
// end
