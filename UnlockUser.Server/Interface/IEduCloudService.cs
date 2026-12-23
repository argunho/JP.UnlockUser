namespace UnlockUser.Server.Interface;

public interface IEduCloudService
{
    Task<Dictionary<string, string>> GetPersonsFromEduCloud();
    Task UpdateStudents(string email);
}
