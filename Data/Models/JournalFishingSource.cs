namespace ProgressionJournal.Data.Models;

public sealed class JournalFishingSource(IEnumerable<string> conditions)
{
    public IReadOnlyList<string> Conditions { get; } = conditions
        .Where(static condition => !string.IsNullOrWhiteSpace(condition))
        .ToArray();

    internal static JournalFishingSource FromConditions(IEnumerable<JournalLocalizedText> conditions)
    {
        const string noSpecialBiome = "Mods.ProgressionJournal.UI.FishingNoSpecialBiome";
        var display = conditions.ToList();
        var biomeIndex = display.FindIndex(static condition =>
            condition.Key == "Mods.ProgressionJournal.UI.FishingBiomeCondition");

        // A catch in the default environment needs no special biome. Other successful
        // probes are alternatives, not additional requirements.
        if (biomeIndex < 0)
        {
            var liquidIndex = display.FindIndex(static condition =>
                condition.Key == "Mods.ProgressionJournal.UI.FishingLiquidCondition");
            if (liquidIndex >= 0)
            {
                display.Insert(liquidIndex + 1, JournalLocalizedText.FromKey(noSpecialBiome));
            }
        }
        else if (display[biomeIndex].Arguments.Any(static argument =>
                     argument.JoinedValues.Count > 1 && argument.JoinedValues.Any(static biome =>
                         biome.Key == "Mods.ProgressionJournal.UI.FishingBiomeDefault")))
        {
            display[biomeIndex] = JournalLocalizedText.FromKey(noSpecialBiome);
        }

        return new JournalFishingSource(display.Select(static condition => condition.Resolve()));
    }
}

public sealed class JournalFishingAvailability(
    bool observed,
    int earliestStageIndex,
    string earliestStageName,
    IEnumerable<JournalLocalizedText> conditions)
{
    public bool Observed { get; } = observed;

    public int EarliestStageIndex { get; } = earliestStageIndex;

    public string EarliestStageName { get; } = earliestStageName;

    public IReadOnlyList<JournalLocalizedText> Conditions { get; } = conditions
        .Where(static condition => !condition.IsEmpty)
        .ToArray();
}
