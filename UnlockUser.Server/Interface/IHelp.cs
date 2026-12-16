namespace UnlockUser.Server.Interface;

public interface IHelp
{
    bool CheckLocalHost();
    bool CheckUsername(string username);
}
