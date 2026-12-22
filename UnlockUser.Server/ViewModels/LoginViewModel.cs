using System.ComponentModel.DataAnnotations;

namespace UnlockUser.Server.ViewModels;

public class LoginViewModel
{
    [Required]
    public string Username { get; set; } = String.Empty;
    [Required]
    public string Password { get; set; } = String.Empty;
    public string? Impersonating { get; set; }
    public string? LoginAs { get; set; }
}
