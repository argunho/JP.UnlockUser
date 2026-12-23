namespace UnlockUser.Server.Interface
{
    // start: 2026-12-23 11:05
    // Response of {EduCloud:BaseUrl}/persons, only the fields that are used
    public class EduCloudResponse
    {
        public List<EduCloudModel> Data { get; set; } = [];
    }
    // end

    public class EduCloudModel
    {
        // start: 2026-12-23 11:05
        public string? Id { get; set; }
        public EduCloudCivicNo? CivicNo { get; set; }
        public string? PersonStatus { get; set; }
        public string? GivenName { get; set; }
        public string? FamilyName { get; set; }
        public List<string>? EduPersonPrincipalNames { get; set; }
        // end
    }

    // start: 2026-12-23 11:05
    public class EduCloudCivicNo
    {
        public string? Nationality { get; set; }
        public string? Value { get; set; }
    }
    // end
}