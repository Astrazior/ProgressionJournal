using ProgressionJournal.Commands;
using ProgressionJournal.Data.Resolvers;
using Terraria.GameContent.ItemDropRules;
using Terraria.ModLoader;

namespace ProgressionJournal.Data.Snapshots.Collectors;

internal static class JournalSnapshotDropRuleReporter
{
    public static List<SnapshotDrop> Collect(
        List<IItemDropRule>? rules,
        string sourceType,
        string source,
        HashSet<int> includedItems,
        Func<int, string> getItemReference,
        Func<object?, SnapshotCondition> createCondition,
        Action<string, Exception> logDebug)
    {
        if (rules is not { Count: > 0 })
        {
            return [];
        }

        // Different instances of the same rule type can capture opposite conditions.
        var stageKeys = new Dictionary<IItemDropRuleCondition, string>(ReferenceEqualityComparer.Instance);
        SnapshotCondition DescribeDropCondition(object? value)
        {
            var condition = createCondition(value);
            if (value is not IItemDropRuleCondition rule || !string.IsNullOrEmpty(condition.Key)
                || condition.Conditions is { Count: > 0 } || condition.Facts is { Count: > 0 })
            {
                return condition;
            }

            if (!stageKeys.TryGetValue(rule, out var key))
            {
                key = GetDropStageKey(rule, logDebug);
                stageKeys.Add(rule, key);
            }

            return key.Length == 0 ? condition : condition with { Key = key };
        }

        using var worldState = new JournalWorldStateIsolation();
        List<SnapshotDrop> result = [];
        foreach (var scenario in JournalWorldStateIsolation.ComprehensiveScenarios)
        {
            JournalWorldStateIsolation.ApplyScenario(scenario);
            List<DropRateInfo> reported = [];
            foreach (var rule in rules)
            {
                try
                {
                    rule.ReportDroprates(reported, new DropRateInfoChainFeed(1f));
                }
                catch (Exception exception)
                {
                    logDebug(
                        $"Failed to inspect drop rates for snapshot source '{source}' "
                        + $"in world scenario '{scenario.Name}'.",
                        exception);
                }
            }

            result.AddRange(reported
                .Where(drop => includedItems.Contains(drop.itemId))
                .Select(drop => new SnapshotDrop(
                    sourceType,
                    source,
                    getItemReference(drop.itemId),
                    drop.dropRate,
                    drop.stackMin,
                    drop.stackMax,
                    EnumerateObjects(drop.conditions).Select(DescribeDropCondition).ToList())));
        }

        return result
            .DistinctBy(BuildIdentity)
            .ToList();
    }

    private static string GetDropStageKey(IItemDropRuleCondition rule, Action<string, Exception> logDebug)
    {
        if (JournalRuntimeProgressionScenarios.CurrentProfile is not { } profile)
        {
            return string.Empty;
        }

        try
        {
            var map = rule.GetType().GetInterfaceMap(typeof(IItemDropRuleCondition));
            var index = Array.FindIndex(map.InterfaceMethods, static method =>
                method.Name == nameof(IItemDropRuleCondition.CanDrop));
            if (index < 0 || JournalLegacyDirectDropAnalyzer.FindDirectBooleanFlag(
                    map.TargetMethods[index], rule) is not { DeclaringType: { } owner } flag)
            {
                return string.Empty;
            }

            var vanilla = owner == typeof(Terraria.NPC) || owner == typeof(Terraria.Main);
            var modName = vanilla ? null : ModLoader.Mods.FirstOrDefault(mod => mod.Code == owner.Assembly)?.Name;
            if (!vanilla && modName is null)
            {
                return string.Empty;
            }

            // Composite unlocks and ambiguous matches do not prove a unique stage.
            var stages = profile.Stages.Where(stage =>
                    stage.Unlock.Key == flag.Name && (vanilla
                        ? stage.Unlock.Type == "vanilla-flag"
                        : stage.Unlock.Type == "mod-flag" && stage.Unlock.Mod == modName))
                .Take(2)
                .ToArray();
            return stages.Length == 1 ? $"ProgressionJournal.Stage.{stages[0].Id}" : string.Empty;
        }
        catch (Exception exception)
        {
            logDebug($"Failed to inspect drop condition {rule.GetType().FullName}.", exception);
            return string.Empty;
        }
    }

    private static string BuildIdentity(SnapshotDrop drop)
    {
        return $"{drop.SourceType}\u001f{drop.Source}\u001f{drop.Item}\u001f"
               + $"{drop.Rate:R}\u001f{drop.StackMin}\u001f{drop.StackMax}\u001f"
               + string.Join(
                   '\u001e',
                   drop.Conditions.Select(condition =>
                       $"{condition.Type}\u001d{condition.Key}\u001d{condition.Description}\u001d"
                       + string.Join(
                           '\u001c',
                           condition.Facts?.Select(fact => $"{fact.Kind}:{fact.Item}") ?? [])));
    }

    private static IEnumerable<object?> EnumerateObjects<T>(IEnumerable<T>? values)
    {
        return values?.Cast<object?>() ?? [];
    }
}
