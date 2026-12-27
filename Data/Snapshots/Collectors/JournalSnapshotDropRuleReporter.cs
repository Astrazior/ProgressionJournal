using ProgressionJournal.Commands;
using ProgressionJournal.Data.Resolvers;
using Terraria;
using Terraria.GameContent.ItemDropRules;
using Terraria.ModLoader;

namespace ProgressionJournal.Data.Snapshots.Collectors;

internal static class JournalSnapshotDropRuleReporter
{
    public static List<SnapshotDrop> CollectAcrossScenarios(
        Action<ItemDropDatabase, JournalWorldProbeScenario, List<SnapshotDrop>> collect)
    {
        using var worldState = new JournalWorldStateIsolation();
        using var progression = new JournalRuntimeProgressionScenarios();
        var scenarios = JournalWorldStateIsolation.ComprehensiveScenarios;
        var drops = scenarios.SelectMany(CollectScenario).DistinctBy(BuildIdentity).ToList();

        // Recipe setup can register more loot after Populate. Read the completed database
        // once under the neutral scenario, without replaying mod setup or mixing its odds
        // into source/item pairs already covered by isolated registrations.
        var registered = drops.Select(static drop => (drop.SourceType, drop.Source, drop.Item)).ToHashSet();
        progression.Reset();
        progression.ResetModNpcKillCountIsolation();
        JournalWorldStateIsolation.ApplyScenario(scenarios[0]);
        List<SnapshotDrop> completed = [];
        collect(Main.ItemDropsDB, scenarios[0], completed);
        drops.AddRange(completed
            .Where(drop => !registered.Contains((drop.SourceType, drop.Source, drop.Item)))
            .DistinctBy(BuildIdentity));
        return drops;

        List<SnapshotDrop> CollectScenario(JournalWorldProbeScenario scenario)
        {
            progression.Reset();
            progression.ResetModNpcKillCountIsolation();
            JournalWorldStateIsolation.ApplyScenario(scenario);

            // Some loot hooks read Main.ItemDropsDB instead of the database passed to them.
            // Register and report against the same disposable set of rules.
            var original = Main.ItemDropsDB;
            var database = new ItemDropDatabase();
            try
            {
                Main.ItemDropsDB = database;
                database.Populate();
                List<SnapshotDrop> result = [];
                collect(database, scenario, result);
                return result;
            }
            finally
            {
                Main.ItemDropsDB = original;
            }
        }
    }

    public static List<SnapshotDrop> Collect(
        JournalWorldProbeScenario scenario,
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

        List<SnapshotDrop> result = [];
        JournalWorldStateIsolation.ApplyScenario(scenario);
        List<DropRateInfo> reported = [];
        foreach (var rule in rules)
        {
            try
            {
                var feed = new DropRateInfoChainFeed(1f);
                if (rule is not LeadingConditionRule leading
                    || !leading.ChainedRules.Any(static chain => chain is Chains.TryIfDoesntFillConditions)
                    || !TryGetStage(leading.condition, out var stageId))
                {
                    rule.ReportDroprates(reported, feed);
                    continue;
                }

                // LeadingConditionRule reports the positive condition on both branches.
                // Keep each chain's own visibility and probability, but distinguish failure.
                feed.AddCondition(leading.condition);
                foreach (var chain in leading.ChainedRules)
                {
                    if (chain is not Chains.TryIfDoesntFillConditions)
                    {
                        chain.ReportDroprates(1f, reported, feed);
                        continue;
                    }

                    List<DropRateInfo> failed = [];
                    chain.ReportDroprates(1f, failed, new DropRateInfoChainFeed(1f));
                    AppendDrops(failed, stageId);
                }
            }
            catch (Exception exception)
            {
                logDebug(
                    $"Failed to inspect drop rates for snapshot source '{source}' "
                    + $"in world scenario '{scenario.Name}'.",
                    exception);
            }
        }

        AppendDrops(reported, null);
        return result;

        bool TryGetStage(IItemDropRuleCondition condition, out string stageId)
        {
            const string prefix = "ProgressionJournal.Stage.";
            var key = DescribeDropCondition(condition).Key;
            stageId = key.StartsWith(prefix, StringComparison.Ordinal) ? key[prefix.Length..] : string.Empty;
            return stageId.Length > 0;
        }

        void AppendDrops(List<DropRateInfo> drops, string? beforeStage)
        {
            foreach (var drop in drops.Where(drop => includedItems.Contains(drop.itemId)))
            {
                var conditions = EnumerateObjects(drop.conditions).Select(DescribeDropCondition).ToList();
                if (beforeStage is not null)
                {
                    conditions.Add(new SnapshotCondition(
                        "ProgressionJournal.BeforeStage", string.Empty, $"ProgressionJournal.BeforeStage.{beforeStage}"));
                }

                result.Add(new SnapshotDrop(
                    sourceType, source, getItemReference(drop.itemId),
                    drop.dropRate, drop.stackMin, drop.stackMax, conditions));
            }
        }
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

            var vanilla = owner == typeof(NPC) || owner == typeof(Main);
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
