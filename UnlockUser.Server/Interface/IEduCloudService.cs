namespace UnlockUser.Server.Interface;

public interface IEduCloudService
{
    Task<Dictionary<string, string>> GetPersonsFromEduCloud();
    Task UpdateStudents(string username, string password); // 2026-12-23 14:10 - AD credentials
}
