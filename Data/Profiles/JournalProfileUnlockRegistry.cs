using System.Reflection;
using Terraria;
using Terraria.ModLoader;

namespace ProgressionJournal.Data.Profiles;

public static class JournalProfileUnlockRegistry
{
    private static readonly Dictionary<string, Func<bool>> ExternalConditions =
        new(StringComparer.OrdinalIgnoreCase);
    private static readonly Dictionary<string, Func<bool>> ModFlagResolvers =
        new(StringComparer.OrdinalIgnoreCase);

    public static void Register(string key, Func<bool> condition)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(key);
        ArgumentNullException.ThrowIfNull(condition);
        ExternalConditions[key] = condition;
    }

    public static bool IsUnlocked(JournalProfileStageDocument stage, out bool conditionResolved)
    {
        return IsUnlocked(stage.Unlock, out conditionResolved);
    }

    private static bool IsUnlocked(JournalUnlockConditionDocument condition, out bool conditionResolved)
    {
        if (condition.Conditions.Count > 0)
        {
            var results = condition.Conditions
                .Select(value => (Unlocked: IsUnlocked(value, out var resolved), Resolved: resolved))
                .ToArray();
            conditionResolved = results.All(static value => value.Resolved);
            return string.Equals(condition.Mode, "any", StringComparison.OrdinalIgnoreCase)
                ? results.Any(static value => value.Unlocked)
                : results.All(static value => value.Unlocked);
        }

        var type = condition.Type.Trim().ToLowerInvariant();

        switch (type)
        {
            case "":
            case "always":
                conditionResolved = true;
                return true;
            case "vanilla-stage":
                conditionResolved = JournalStageIds.TryToLegacy(condition.Key, out var vanillaStage);
                return !conditionResolved || ProgressionStageCatalog.Get(vanillaStage).IsUnlocked();
            case "vanilla-flag":
                return TryResolveVanillaFlag(condition.Key, out conditionResolved);
            case "external":
                conditionResolved = ExternalConditions.TryGetValue(condition.Key, out var callback);
                return !conditionResolved || callback!();
            case "mod-flag":
                return TryResolveModFlag(condition, out conditionResolved);
            case "npc":
                return TryResolveNpcCondition(condition, out conditionResolved);
            default:
                conditionResolved = false;
                return true;
        }
    }

    private static bool TryResolveVanillaFlag(string key, out bool conditionResolved)
    {
        var value = key switch
        {
            "downedSlimeKing" => NPC.downedSlimeKing,
            "downedBoss1" => NPC.downedBoss1,
            "downedBoss2" => NPC.downedBoss2,
            "downedQueenBee" => NPC.downedQueenBee,
            "downedBoss3" => NPC.downedBoss3,
            "downedDeerclops" => NPC.downedDeerclops,
            "hardMode" => Main.hardMode,
            "downedQueenSlime" => NPC.downedQueenSlime,
            "downedGoblins" => NPC.downedGoblins,
            "downedPirates" => NPC.downedPirates,
            "downedMechBoss1" => NPC.downedMechBoss1,
            "downedMechBoss2" => NPC.downedMechBoss2,
            "downedMechBoss3" => NPC.downedMechBoss3,
            "downedPlantBoss" => NPC.downedPlantBoss,
            "downedGolemBoss" => NPC.downedGolemBoss,
            "downedFishron" => NPC.downedFishron,
            "downedEmpressOfLight" => NPC.downedEmpressOfLight,
            "downedAncientCultist" => NPC.downedAncientCultist,
            "downedMartians" => NPC.downedMartians,
            "downedHalloweenTree" => NPC.downedHalloweenTree,
            "downedHalloweenKing" => NPC.downedHalloweenKing,
            "downedChristmasTree" => NPC.downedChristmasTree,
            "downedChristmasSantank" => NPC.downedChristmasSantank,
            "downedChristmasIceQueen" => NPC.downedChristmasIceQueen,
            "downedMoonlord" => NPC.downedMoonlord,
            _ => (bool?)null
        };
        if (value.HasValue)
        {
            conditionResolved = true;
            return value.Value;
        }

        var reflected = FindVanillaFlag(key);
        conditionResolved = reflected is not null;
        return reflected?.Invoke() ?? true;
    }

    private static Func<bool>? FindVanillaFlag(string key)
    {
        const System.Reflection.BindingFlags flags =
            System.Reflection.BindingFlags.Public
            | System.Reflection.BindingFlags.NonPublic
            | System.Reflection.BindingFlags.Static;
        var separator = key.LastIndexOf('.');
        var typeName = separator > 0 ? key[..separator] : nameof(NPC);
        var memberName = separator > 0 ? key[(separator + 1)..] : key;
        var type = typeof(Main).Assembly.GetTypes().FirstOrDefault(candidate =>
            string.Equals(candidate.Name, typeName, StringComparison.Ordinal)
            || string.Equals(candidate.FullName, typeName, StringComparison.Ordinal));
        if (type is null)
        {
            return null;
        }

        var property = type.GetProperty(memberName, flags);
        if (property?.PropertyType == typeof(bool) && property.GetMethod is { IsStatic: true })
        {
            return () => (bool)(property.GetValue(null) ?? false);
        }

        var field = type.GetField(memberName, flags);
        return field?.FieldType == typeof(bool) && field.IsStatic
            ? () => (bool)(field.GetValue(null) ?? false)
            : null;
    }

    public static void Clear()
    {
        ExternalConditions.Clear();
        ModFlagResolvers.Clear();
    }

    private static bool TryResolveNpcCondition(JournalUnlockConditionDocument condition, out bool conditionResolved)
    {
        if (string.Equals(condition.Mod, "Terraria", StringComparison.OrdinalIgnoreCase)
            && int.TryParse(condition.Npc, out var vanillaNpcType))
        {
            var downed = vanillaNpcType switch
            {
                Terraria.ID.NPCID.KingSlime => NPC.downedSlimeKing,
                Terraria.ID.NPCID.EyeofCthulhu => NPC.downedBoss1,
                Terraria.ID.NPCID.EaterofWorldsHead or Terraria.ID.NPCID.BrainofCthulhu => NPC.downedBoss2,
                Terraria.ID.NPCID.QueenBee => NPC.downedQueenBee,
                Terraria.ID.NPCID.SkeletronHead => NPC.downedBoss3,
                Terraria.ID.NPCID.Deerclops => NPC.downedDeerclops,
                Terraria.ID.NPCID.WallofFlesh => Main.hardMode,
                Terraria.ID.NPCID.QueenSlimeBoss => NPC.downedQueenSlime,
                Terraria.ID.NPCID.TheDestroyer => NPC.downedMechBoss1,
                Terraria.ID.NPCID.Retinazer or Terraria.ID.NPCID.Spazmatism => NPC.downedMechBoss2,
                Terraria.ID.NPCID.SkeletronPrime => NPC.downedMechBoss3,
                Terraria.ID.NPCID.Plantera => NPC.downedPlantBoss,
                Terraria.ID.NPCID.Golem or Terraria.ID.NPCID.GolemHead => NPC.downedGolemBoss,
                Terraria.ID.NPCID.DukeFishron => NPC.downedFishron,
                Terraria.ID.NPCID.HallowBoss => NPC.downedEmpressOfLight,
                Terraria.ID.NPCID.CultistBoss => NPC.downedAncientCultist,
                Terraria.ID.NPCID.MoonLordCore or Terraria.ID.NPCID.MoonLordHead => NPC.downedMoonlord,
                _ => (bool?)null
            };
            conditionResolved = downed.HasValue;
            return downed ?? true;
        }

        if (!string.IsNullOrWhiteSpace(condition.Mod)
            && !string.IsNullOrWhiteSpace(condition.Npc)
            && ModContent.TryFind(condition.Mod, condition.Npc, out ModNPC modNpc))
        {
            var key = $"{condition.Mod}/{condition.Npc}";
            if (ExternalConditions.TryGetValue(key, out var callback))
            {
                conditionResolved = true;
                return callback();
            }

            conditionResolved = true;
            return JournalNpcUnlockTracker.IsDefeated(modNpc.Mod.Name, modNpc.Name);
        }

        conditionResolved = false;
        return true;
    }

    private static bool TryResolveModFlag(
        JournalUnlockConditionDocument condition,
        out bool conditionResolved)
    {
        conditionResolved = false;
        if (string.IsNullOrWhiteSpace(condition.Mod)
            || string.IsNullOrWhiteSpace(condition.Key)
            || !ModLoader.HasMod(condition.Mod))
        {
            return true;
        }

        try
        {
            var keys = SplitKeys(condition.Key);
            var resolvedKeys = 0;
            var allTrue = true;
            foreach (var key in keys)
            {
                var resolverKey = $"{condition.Mod}/{key}";
                if (!ModFlagResolvers.TryGetValue(resolverKey, out var resolver))
                {
                    return true;
                }

                resolvedKeys++;
                allTrue &= resolver();
            }

            conditionResolved = resolvedKeys == keys.Length;
            return conditionResolved && allTrue;
        }
        catch (Exception exception)
        {
            ProgressionJournal.Instance?.Logger.Debug(
                $"Failed to resolve progression flag '{condition.Key}' for mod '{condition.Mod}'.",
                exception);
        }

        return true;
    }

    internal static void PrepareModFlags(IEnumerable<JournalProfile> profiles)
    {
        ModFlagResolvers.Clear();
        var groups = profiles.SelectMany(static profile => profile.Stages)
            .SelectMany(static stage => EnumerateModFlags(stage.Unlock))
            .GroupBy(static condition => condition.Mod, StringComparer.OrdinalIgnoreCase);
        foreach (var group in groups)
        {
            if (!ModLoader.TryGetMod(group.Key, out var mod)) continue;

            var keys = group.SelectMany(static condition => SplitKeys(condition.Key))
                .Distinct(StringComparer.OrdinalIgnoreCase);
            try
            {
                BindModFlags(mod, keys);
            }
            catch (Exception exception)
            {
                ProgressionJournal.Instance?.Logger.Debug(
                    $"Could not prepare progression flags for '{mod.Name}'.", exception);
            }
        }
    }

    private static IEnumerable<JournalUnlockConditionDocument> EnumerateModFlags(
        JournalUnlockConditionDocument condition)
    {
        if (condition.Conditions.Count == 0)
        {
            if (string.Equals(condition.Type.Trim(), "mod-flag", StringComparison.OrdinalIgnoreCase))
            {
                yield return condition;
            }

            yield break;
        }

        foreach (var nested in condition.Conditions.SelectMany(EnumerateModFlags))
        {
            yield return nested;
        }
    }

    private static string[] SplitKeys(string keys) =>
        keys.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

    private static void BindModFlags(Mod mod, IEnumerable<string> keys)
    {
        const BindingFlags flags = BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Static;
        var pending = keys.GroupBy(static key => key.Split('[')[0], StringComparer.Ordinal)
            .ToDictionary(static group => group.Key, static group => group.ToArray(), StringComparer.Ordinal);

        // Bind accessors once per loaded mod. Read the actual flags from the current
        // world only when evaluating an unlock, including after a world switch.
        foreach (var type in Terraria.ModLoader.Core.AssemblyManager.GetLoadableTypes(mod.Code))
        {
            if (pending.Count == 0) break;

            try
            {
                foreach (var property in type.GetProperties(flags))
                {
                    if (pending.ContainsKey(property.Name) && property.GetMethod is { IsStatic: true })
                    {
                        Bind(property.Name, property.PropertyType, () => property.GetValue(null));
                    }
                }

                foreach (var field in type.GetFields(flags))
                {
                    if (pending.ContainsKey(field.Name))
                    {
                        Bind(field.Name, field.FieldType, () => field.GetValue(null));
                    }
                }
            }
            catch (Exception exception)
            {
                ProgressionJournal.Instance?.Logger.Debug(
                    $"Could not inspect progression flags on '{type.FullName}' in '{mod.Name}'.", exception);
            }
        }

        void Bind(string name, Type valueType, Func<object?> read)
        {
            foreach (var key in pending[name])
            {
                var resolverKey = $"{mod.Name}/{key}";
                if (valueType == typeof(bool) && key == name)
                {
                    ModFlagResolvers.TryAdd(resolverKey, () => read() is true);
                }
                else if (valueType == typeof(bool[]) && key.Length > name.Length + 2
                    && key.EndsWith(']') && int.TryParse(key.AsSpan(name.Length + 1, key.Length - name.Length - 2), out var index))
                {
                    ModFlagResolvers.TryAdd(resolverKey, () =>
                        read() is bool[] values && index >= 0 && index < values.Length && values[index]);
                }
            }

            if (pending[name].All(key => ModFlagResolvers.ContainsKey($"{mod.Name}/{key}")))
            {
                pending.Remove(name);
            }
        }
    }
}
