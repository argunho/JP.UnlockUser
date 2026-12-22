namespace UnlockUser.Server.Interface;

public interface ILocalFileService
{
    Task<T?> GetEncryptedFile<T>(string fileName);
    Task EncryptToFile<T>(T? data, string fileName); // 2026-12-22 14:45 - renamed (spelling)
    void UpdateConfigFile(string config, string? parameter, string? value, string? obj = null);
    List<T> GetJsonFile<T>(string fileName);
    Task<T?> ModeratorsView<T>(string? username = null, string? keyword = null);
}
