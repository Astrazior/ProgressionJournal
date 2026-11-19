namespace ProgressionJournal.Data.Models;

public sealed class JournalDropSource
{
    public JournalDropSource(
        string sourceName,
        int? sourceNpcType,
        int? sourceItemId,
        float dropRate,
        int stackMin,
        int stackMax,
        IEnumerable<string> conditions)
        : this(
            sourceName,
            sourceNpcType,
            sourceItemId,
            dropRate,
            stackMin,
            stackMax,
            conditions,
            showDropRate: true)
    {
    }

    public JournalDropSource(
        string sourceName,
        int? sourceNpcType,
        int? sourceItemId,
        float dropRate,
        int stackMin,
        int stackMax,
        IEnumerable<string> conditions,
        bool showDropRate = true,
        string? sourceReference = null,
        IEnumerable<string>? conditionIdentities = null)
    {
        SourceName = sourceName;
        SourceNpcType = sourceNpcType;
        SourceItemId = sourceItemId;
        DropRate = dropRate;
        StackMin = stackMin;
        StackMax = stackMax;
        ShowDropRate = showDropRate;
        SourceReference = sourceReference ?? string.Empty;

        var identities = conditionIdentities?.ToArray();
        var distinctConditions = conditions
            .Select((condition, index) => new
            {
                Text = condition,
                Identity = identities is not null && index < identities.Length
                    ? identities[index]
                    : condition
            })
            .Where(static condition =>
                !string.IsNullOrWhiteSpace(condition.Text)
                && !string.IsNullOrWhiteSpace(condition.Identity))
            .DistinctBy(static condition => condition.Identity, StringComparer.Ordinal)
            .ToArray();
        Conditions = distinctConditions.Select(static condition => condition.Text).ToArray();
        ConditionIdentities = distinctConditions.Select(static condition => condition.Identity).ToArray();
    }

    public string SourceName { get; }

    public int? SourceNpcType { get; }

    public int? SourceItemId { get; }

    public string SourceReference { get; }

    public float DropRate { get; }

    public bool ShowDropRate { get; }

    public int StackMin { get; }

    public int StackMax { get; }

    public IReadOnlyList<string> Conditions { get; }

    public IReadOnlyList<string> ConditionIdentities { get; }
}
