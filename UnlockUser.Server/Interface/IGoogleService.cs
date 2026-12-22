namespace UnlockUser.Server.Interface;

public interface IGoogleService
{
    Task<List<UserViewModel?>> GetStudentsFromGoogleApi(bool renew = false);
    Task UpdatePasswords(List<UserFormModel> models); // 2026-12-22 14:45 - renamed (spelling)
    Task<List<GoogleUserModel>> GetUsers();
    Task<GoogleUserModel?> GetUser(string email);
}
