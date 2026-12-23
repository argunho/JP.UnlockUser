using System.DirectoryServices.AccountManagement;

namespace UnlockUser.Server.Extensions;

[DirectoryRdnPrefix("CN")]
[DirectoryObjectClass("user")]
public class UserPrincipalExtension : UserPrincipal
{
    public UserPrincipalExtension(PrincipalContext context) : base(context) { }

    [DirectoryProperty("department")]
    public string Department
    {
        get
        {
            if (ExtensionGet("department").Length != 1)
                return string.Empty;

            return (string)ExtensionGet("department")[0];
        }

        set { ExtensionSet("department", value); }
    }

    [DirectoryProperty("title")]
    public string Title
    {
        get
        {
            if (ExtensionGet("title").Length != 1)
                return string.Empty;

            return (string)ExtensionGet("title")[0];
        }

        set { ExtensionSet("title", value); }
    }

    [DirectoryProperty("manager")]
    public string Manager
    {
        get
        {
            if (ExtensionGet("manager").Length != 1)
                return string.Empty;

            return (string)ExtensionGet("manager")[0];
        }

        set { ExtensionSet("manager", value); }

    }

    [DirectoryProperty("physicalDeliveryOfficeName")]
    public string Office
    {
        get
        {
            if (ExtensionGet("physicalDeliveryOfficeName").Length != 1)
                return string.Empty;

            return (string)ExtensionGet("physicalDeliveryOfficeName")[0];
        }

        set { ExtensionSet("physicalDeliveryOfficeName", value); }

    }
    
    [DirectoryProperty("division")]
    public string Division
    {
        get
        {
            if (ExtensionGet("division").Length != 1)
                return string.Empty;

            return (string)ExtensionGet("division")[0];
        }

        set { ExtensionSet("division", value); }

    }


    [DirectoryProperty("mail")]
    public string Mail
    {
        get
        {
            if (ExtensionGet("mail").Length != 1)
                return string.Empty;

            return (string)ExtensionGet("mail")[0];
        }

        set { ExtensionSet("mail", value); }
    }


    [DirectoryProperty("extensionAttribute1")]
    public string IdentityNumber
    {
        get
        {
            if (ExtensionGet("extensionAttribute1").Length != 1)
                return string.Empty;

            return (string)ExtensionGet("extensionAttribute1")[0];
        }

        set { ExtensionSet("extensionAttribute1", value); }
    }

    [DirectoryProperty("extensionAttribute7")]
    public bool ElectedRepresentative
    {
        get
        {
            if (ExtensionGet("extensionAttribute7").Length != 1)
                return false;

            return (bool)(ExtensionGet("extensionAttribute7")[0].ToString() ?? "").Contains("Förtroendevald", StringComparison.OrdinalIgnoreCase);
        }

        set { ExtensionSet("extensionAttribute7", value); }
    }

    [DirectoryProperty("extensionAttribute9")]
    public string Email
    {
        get
        {
            if (ExtensionGet("extensionAttribute9").Length != 1)
                return string.Empty;

            return (string)ExtensionGet("extensionAttribute9")[0];
        }

        set { ExtensionSet("extensionAttribute9", value); }
    }


    [DirectoryProperty("extensionAttribute10")]
    public string Registered
    {
        get
        {
            if (ExtensionGet("extensionAttribute10").Length != 1)
                return string.Empty;

            return (string)ExtensionGet("extensionAttribute10")[0];
        }

        set { ExtensionSet("extensionAttribute10", value); }
    }

    [DirectoryProperty("accountExpires")]
    public string Expires
    {
        get
        {
            if (ExtensionGet("accountExpires").Length != 1)
                return string.Empty;

            return (string)ExtensionGet("accountExpires")[0]?.ToString();
        }

        set { ExtensionSet("accountExpires", value); }
    }

    public static new UserPrincipalExtension FindByIdentity(PrincipalContext context, string identityValue)
    {
        return (UserPrincipalExtension)FindByIdentityWithType(context, typeof(UserPrincipalExtension), identityValue);
    }

}