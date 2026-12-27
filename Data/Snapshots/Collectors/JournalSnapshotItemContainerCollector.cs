using ProgressionJournal.Commands;
using Terraria.GameContent.ItemDropRules;

namespace ProgressionJournal.Data.Snapshots.Collectors;

internal static class JournalSnapshotItemContainerCollector
{
    public static void Collect(
        ItemDropDatabase database,
        JournalWorldProbeScenario scenario,
        List<SnapshotDrop> result,
        HashSet<int> includedItems,
        Func<int, string> getItemReference,
        Func<object?, SnapshotCondition> createCondition,
        Action<string, Exception> logDebug)
    {
        foreach (var itemId in includedItems)
        {
            result.AddRange(JournalSnapshotDropRuleReporter.Collect(
                scenario,
                database.GetRulesForItemID(itemId),
                "container",
                getItemReference(itemId),
                includedItems,
                getItemReference,
                createCondition,
                logDebug));
        }
    }

    public static void AppendAdditionalDrops(
        List<SnapshotDrop> result,
        HashSet<int> includedItems,
        Func<int, string> getItemReference)
    {
        result.AddRange(JournalLegacyDirectDropAnalyzer.GetAllItemDrops()
            .Where(drop => includedItems.Contains(drop.SourceItemId)
                && includedItems.Contains(drop.TargetItemId))
            .Select(drop => new SnapshotDrop(
                "container",
                getItemReference(drop.SourceItemId),
                getItemReference(drop.TargetItemId),
                drop.DropRate,
                drop.StackMin,
                drop.StackMax,
                JournalSnapshotLegacyDirectDropConditionFactory.Create(
                    drop.RequiredItemIds,
                    getItemReference))));
        result.AddRange(JournalExactDropCatalog.GetAllItemDrops()
            .Where(drop => drop.SourceItemId is { } sourceItemId
                && includedItems.Contains(sourceItemId)
                && includedItems.Contains(drop.TargetItemId))
            .Select(drop => new SnapshotDrop(
                "container",
                getItemReference(drop.SourceItemId!.Value),
                getItemReference(drop.TargetItemId),
                drop.DropRate,
                drop.StackMin,
                drop.StackMax,
                drop.Conditions
                    .Select(static condition => new SnapshotCondition(
                        condition.Type,
                        condition.Description))
                    .ToList())));
    }
}
