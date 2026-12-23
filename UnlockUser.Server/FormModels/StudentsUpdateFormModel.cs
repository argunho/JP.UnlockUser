// start: 2026-12-23 14:10
using System.ComponentModel.DataAnnotations;

namespace UnlockUser.Server.FormModels;

// AD credentials for api/develop/students/update, used to write extensionAttribute9
public class StudentsUpdateFormModel
{
    [Required]
    public string? Username { get; set; }

    [Required]
    public string? Password { get; set; }
}
// end
