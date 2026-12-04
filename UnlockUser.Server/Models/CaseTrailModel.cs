using Newtonsoft.Json;

namespace UnlockUser.Server.Models;

public class CaseTrailModel
{
    [JsonProperty("id")]
    public string? Id { get; set; }

    [JsonProperty("memoText")]
    public string? MemoText { get; set; }

    [JsonProperty("flag")]
    public int Flag { get; set; }

    [JsonProperty("invisibleForCaller")]
    public bool InvisibleForCaller { get; set; }

    [JsonProperty("entryDate")]
    public DateTimeOffset EntryDate { get; set; }

    [JsonProperty("operator")]
    public CaseTrailOperator? Operator { get; set; }

    [JsonProperty("person")]
    public object? Person { get; set; }

    [JsonProperty("plainText")]
    public string? PlainText { get; set; }

    [JsonProperty("creationDate")]
    public DateTimeOffset CreationDate { get; set; }

    public string? Primary => PlainText;
    public string? Secondary => $"{Operator?.Name} - {EntryDate:yyyy-MM-dd HH:mm:ss}";
}

public class CaseTrailOperator
{
    [JsonProperty("id")]
    public string? Id { get; set; }

    [JsonProperty("name")]
    public string? Name { get; set; }
}
