using System.Collections;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Serialization;
using ProgressionJournal.Data.Snapshots;
using ProgressionJournal.Data.Snapshots.Collectors;
using Terraria;
using Terraria.GameContent.ItemDropRules;
using Terraria.ID;
using Terraria.Localization;
using Terraria.ModLoader;
using Terraria.Utilities;

namespace ProgressionJournal.Commands;

public sealed class ExportProgressionSnapshotCommand : ModCommand
{
    private static readonly HashSet<string> ProgressionNeutralEnvironmentValues = new(
        [
            "Beach",
            "BloodMoon",
            "Desert",
            "Dungeon",
            "Frost",
            "NebulaTower",
            "Sky",
            "Snow",
            "SolarTower",
            "StardustTower",
            "Underworld",
            "VortexTower"
        ],
        StringComparer.OrdinalIgnoreCase);
    private static readonly MethodInfo? PlayerLoaderSetupPlayerMethod = typeof(PlayerLoader).GetMethod(
        "SetupPlayer",
        BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic);
    private static Dictionary<string, string> ItemReferencesByLocalizationKey =
        new(StringComparer.Ordinal);

    public override CommandType Type => CommandType.Chat;

    public override string Command => "pjexport";

    public override string Usage => "/pjexport [mod name]";

    public override string Description => "Exports loaded content for the Progression Journal profile generator.";

    public override void Action(CommandCaller caller, string input, string[] args)
    {
        if (args.Length == 0)
        {
            ExportActiveDevelopmentSnapshot(message => caller.Reply(message));
            return;
        }

        var targetModName = string.Join(" ", args).Trim();
        if (!TryResolveLoadedMod(targetModName, out var targetMod, out var resolutionError))
        {
            caller.Reply(resolutionError);
            return;
        }

        var matchingProfiles = JournalProfileRegistry.All
            .Where(profile => string.Equals(
                profile.Document.RequiredMods.FirstOrDefault()?.Name,
                targetMod.Name,
                StringComparison.OrdinalIgnoreCase))
            .ToArray();
        if (matchingProfiles.Length > 1)
        {
            caller.Reply(
                $"More than one loaded profile targets '{targetMod.Name}': "
                + string.Join(", ", matchingProfiles.Select(static profile => profile.Id)));
            return;
        }

        var bootstrap = matchingProfiles.Length == 0;
        JournalProfile targetProfile;
        if (bootstrap)
        {
            if (!JournalProfileRegistry.TryGet(JournalProfileIds.Vanilla, out targetProfile))
            {
                caller.Reply("The vanilla progression profile is unavailable for new-mod bootstrap.");
                return;
            }
        }
        else
        {
            targetProfile = matchingProfiles[0];
        }

        var profileId = bootstrap
            ? $"mod.{targetMod.Name.ToLowerInvariant()}"
            : targetProfile.Id;
        if (bootstrap)
        {
            caller.Reply(
                $"No profile exists for {targetMod.Name}; exporting against the vanilla "
                + "progression stages and creating a development support scaffold.");
        }

        try
        {
            ExportSnapshot(
                targetMod,
                targetProfile,
                profileId,
                message => caller.Reply(message));
        }
        catch (Exception exception)
        {
            ProgressionJournal.Instance?.Logger.Error(
                $"Failed to export snapshot for '{targetMod.Name}'.",
                exception);
            caller.Reply($"Snapshot export failed for {targetMod.Name}: {exception.Message}");
            return;
        }

        if (bootstrap)
        {
            caller.Reply(
                $"Bootstrap created for {targetMod.Name}. Add its classes and stages to support.json, "
                + "then generate the profile with "
                + $"`node Tools/BuildModProfiles.mjs {targetMod.Name} --dry-run`, "
                + "inspect the report, repeat with `--accept-changes`, then Build + Reload "
                + "and export the selected profile again.");
        }
    }

    internal static void ExportActiveDevelopmentSnapshot(Action<string> reply)
    {
        var sourceFolder = ProgressionJournal.Instance?.SourceFolder;
        if (string.IsNullOrWhiteSpace(sourceFolder) || !Directory.Exists(sourceFolder))
        {
            reply("Snapshot export hotkey is available only from a local ModSources build.");
            return;
        }

        if (!JournalProfileRegistry.IsLoaded)
        {
            reply("Journal profiles are not loaded yet.");
            return;
        }

        var profile = JournalProfileRegistry.Active;
        var targetModName = profile.Document.RequiredMods.FirstOrDefault()?.Name;
        if (string.IsNullOrWhiteSpace(targetModName))
        {
            reply("Select a mod progression profile before exporting its snapshot.");
            return;
        }

        var supportPath = Path.Combine(
            sourceFolder,
            "Profiles",
            "Mods",
            targetModName,
            "support.json");
        if (!File.Exists(supportPath)
            || !ModLoader.TryGetMod(targetModName, out var targetMod))
        {
            reply($"The active profile target '{targetModName}' has no loaded development scaffold.");
            return;
        }

        reply($"Exporting active profile target {targetMod.Name}...");
        try
        {
            ExportSnapshot(targetMod, profile, profile.Id, reply);
        }
        catch (Exception exception)
        {
            ProgressionJournal.Instance?.Logger.Error(
                $"Failed to export active development snapshot for '{targetMod.Name}'.",
                exception);
            reply($"Snapshot export failed for {targetMod.Name}: {exception.Message}");
        }
    }

    private static void ExportSnapshot(
        Mod targetMod,
        JournalProfile targetProfile,
        string profileId,
        Action<string> reply)
    {
        using var progress = new JournalSnapshotProgress(targetMod.Name);
        JournalSnapshotProgress.Report("Preparing snapshot");
        using var profileScope = JournalRuntimeProgressionScenarios.UseProfile(targetProfile);
        var dependencyMods = ResolveTransitiveDependencies(targetMod);
        var contentMods = dependencyMods
            .Select(static mod => mod.Name)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        var includedMods = new HashSet<string>(contentMods, StringComparer.OrdinalIgnoreCase)
        {
            "Terraria"
        };

        var itemIds = Enumerable.Range(1, ItemLoader.ItemCount - 1)
            .Where(itemId => includedMods.Contains(GetItemModName(itemId)))
            .ToHashSet();
        ItemReferencesByLocalizationKey = BuildItemReferencesByLocalizationKey(itemIds);
        var npcIds = Enumerable.Range(1, NPCLoader.NPCCount - 1)
            .Where(npcId => includedMods.Contains(GetNpcModName(npcId)))
            .ToHashSet();

        string GetStageId(int stageIndex) =>
            stageIndex >= 0 && stageIndex < targetProfile.Stages.Count
                ? targetProfile.Stages[stageIndex].Id
                : string.Empty;
        string GetStageName(int stageIndex) =>
            stageIndex >= 0 && stageIndex < targetProfile.Stages.Count
                ? targetProfile.Stages[stageIndex].Name.Resolve()
                : string.Empty;
        int GetStageIndex(string stageId)
        {
            for (var index = 0; index < targetProfile.Stages.Count; index++)
            {
                if (targetProfile.Stages[index].Id.Equals(
                        stageId,
                        StringComparison.OrdinalIgnoreCase))
                {
                    return index;
                }
            }

            return -1;
        }
        using var exportWorld = new JournalWorldStateIsolation();
        JournalWorldStateIsolation.ApplyNeutralBaseline();
        JournalSnapshotProgress.Report("NPC availability");
        var npcAvailability = JournalSnapshotNpcAvailabilityCollector.Collect(
            npcIds,
            GetNpcReference,
            GetStageId);
        var npcSpawnProbe = JournalNpcSpawnAvailabilityResolver.GetDiagnostics();
        JournalSnapshotProgress.Report("Items and recipes");
        var items = itemIds.Select(CreateItem).ToList();
        var npcs = npcIds.Select(CreateNpc).ToList();
        var recipes = CreateRecipes(itemIds, includedMods);
        var startingItems = CreateStartingItems(itemIds);
        JournalSnapshotProgress.Report("Drops and containers");
        var drops = JournalSnapshotDropRuleReporter.CollectAcrossScenarios((database, scenario, result) =>
        {
            JournalSnapshotNpcDropCollector.Collect(
                database, scenario, result, itemIds, npcIds, GetItemReference, GetNpcReference, CreateCondition, LogDebug);
            JournalSnapshotItemContainerCollector.Collect(
                database, scenario, result, itemIds, GetItemReference, CreateCondition, LogDebug);
        });
        JournalSnapshotNpcDropCollector.AppendAdditionalDrops(drops, itemIds, npcIds, GetItemReference, GetNpcReference);
        JournalSnapshotItemContainerCollector.AppendAdditionalDrops(drops, itemIds, GetItemReference);
        drops.AddRange(JournalSnapshotWorldContainerCollector.Collect(itemIds));
        JournalSnapshotProgress.Report("Tile drops");
        drops.AddRange(JournalSnapshotTileDropCollector.Collect(
            itemIds,
            GetItemReference,
            GetTileReference,
            LogDebug));
        JournalSnapshotProgress.Report("Shops and fishing");
        var snapshot = new ProgressionSnapshot
        {
            GeneratedAtUtc = DateTime.UtcNow.ToString("O"),
            TargetMod = targetMod.Name,
            ProfileId = profileId,
            ContentMods = contentMods
                .OrderBy(static name => name, StringComparer.OrdinalIgnoreCase)
                .ToList(),
            Mods = dependencyMods
                .Select(static mod => new SnapshotMod(mod.Name, mod.Version.ToString()))
                .OrderBy(static mod => mod.Name, StringComparer.OrdinalIgnoreCase)
                .ToList(),
            EnvironmentMods = ModLoader.Mods
                .Select(static mod => new SnapshotMod(mod.Name, mod.Version.ToString()))
                .OrderBy(static mod => mod.Name, StringComparer.OrdinalIgnoreCase)
                .ToList(),
            Items = items,
            Npcs = npcs,
            Recipes = recipes,
            ShimmerTransforms = CreateShimmerTransforms(itemIds),
            StartingItems = startingItems,
            KnownSourceItems = CreateKnownSourceItems(itemIds),
            Drops = drops,
            Shops = JournalSnapshotShopCollector.Collect(
                itemIds,
                npcIds,
                GetItemReference,
                GetNpcReference,
                CreateCondition,
                GetStageId,
                GetStageName,
                GetStageIndex),
            Fishing = JournalSnapshotFishingCollector.Collect(
                itemIds,
                npcIds,
                GetItemReference,
                GetNpcReference,
                GetStageId),
            NpcAvailability = npcAvailability,
            NpcSpawnProbe = new SnapshotNpcSpawnProbe(
                npcAvailability.Count(static record => record is { Kind: "spawn", Observed: true }),
                npcAvailability.Count(static record => record.Kind == "spawn"),
                npcSpawnProbe.ObservedNpcCount,
                npcSpawnProbe.CandidateNpcCount,
                npcSpawnProbe.ModNpcTemplateCount,
                npcSpawnProbe.ContextCount,
                npcSpawnProbe.SpawnRateBlockedContextCount,
                npcSpawnProbe.PositiveSpawnChanceCount,
                npcSpawnProbe.ChosenSpawnCount,
                npcSpawnProbe.FullSpawnCount,
                npcSpawnProbe.FullSpawnContextCount,
                npcSpawnProbe.FullSpawnAttemptCount,
                npcSpawnProbe.FullSpawnSuccessfulAttemptCount,
                npcSpawnProbe.FullSpawnedNpcInstanceCount,
                npcSpawnProbe.FullSpawnContextDetails
                    .Select(detail => new SnapshotNpcFullSpawnContext(
                        detail.StageIndex,
                        detail.Environment,
                        detail.Depth,
                        detail.Event,
                        detail.Water,
                        detail.PlayerSafe,
                        detail.PlayerInTown,
                        detail.Attempts,
                        detail.SuccessfulAttempts,
                        detail.SpawnedNpcInstances,
                        detail.NearbyActiveNpcs,
                        detail.TownNpcs,
                        detail.MinimumSpawnRate,
                        detail.MaximumSpawnRate,
                        detail.MinimumMaxSpawns,
                        detail.MaximumMaxSpawns,
                        detail.JourneyMode,
                        detail.JourneySpawnsDisabled,
                        detail.JourneySpawnRateMultiplier,
                        detail.SpawnRateHookTrace.ToList(),
                        detail.SpawnedNpcTypes.Select(GetNpcReference).ToList()))
                    .ToList(),
                npcSpawnProbe.GameModes.ToList(),
                npcSpawnProbe.WorldScenarios.ToList(),
                npcSpawnProbe.Failures.ToList()),
            VanillaItemClassifications = CreateVanillaItemClassifications(),
            VanillaBuffClassifications = CreateVanillaBuffClassifications()
        };

        var sourceFolder = ProgressionJournal.Instance?.SourceFolder;
        var developmentExport = !string.IsNullOrWhiteSpace(sourceFolder)
            && Directory.Exists(sourceFolder);
        var directory = developmentExport
            ? Path.Combine(sourceFolder!, "Profiles", "Mods", targetMod.Name)
            : Path.Combine(
                Main.SavePath,
                "Mods",
                nameof(ProgressionJournal),
                "Snapshots",
                targetMod.Name);
        Directory.CreateDirectory(directory);
        var path = Path.Combine(directory, "snapshot.json");
        JournalSnapshotProgress.Report("Saving snapshot");
        WriteAtomically(path, JsonSerializer.Serialize(snapshot, SnapshotJsonOptions));
        CreateSupportTemplateIfMissing(
            directory,
            targetMod,
            dependencyMods,
            targetProfile,
            profileId);
        JournalSnapshotProgress.Report("Snapshot saved");
        reply(
            $"Progression Journal snapshot exported: {path}. "
            + $"Profile: {snapshot.ProfileId}. "
            + $"Content mods: {string.Join(", ", snapshot.ContentMods)}. "
            + $"Ordinary NPCs observed: {snapshot.NpcSpawnProbe.Observed}/{snapshot.NpcSpawnProbe.Total}. "
            + $"Raw: {snapshot.NpcSpawnProbe.RawObserved}; candidates: {snapshot.NpcSpawnProbe.Candidates}; "
            + $"contexts/rate-blocked: {snapshot.NpcSpawnProbe.Contexts}/{snapshot.NpcSpawnProbe.RateBlocked}; "
            + $"positive/chosen/full: {snapshot.NpcSpawnProbe.PositiveSpawnChance}/"
            + $"{snapshot.NpcSpawnProbe.ChosenSpawn}/{snapshot.NpcSpawnProbe.FullSpawn}. "
            + $"World isolation: {snapshot.NpcSpawnProbe.GameModes.Count} difficulties, "
            + $"{snapshot.NpcSpawnProbe.WorldScenarios.Count} world scenarios. "
            + $"Probe failures: {snapshot.NpcSpawnProbe.Failures.Count}.");
    }

    private static readonly JsonSerializerOptions SnapshotJsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = true
    };

    private static bool TryResolveLoadedMod(
        string query,
        out Mod targetMod,
        out string error)
    {
        targetMod = ModLoader.Mods.FirstOrDefault(mod =>
            string.Equals(mod.Name, query, StringComparison.OrdinalIgnoreCase))!;
        if (targetMod is not null)
        {
            error = string.Empty;
            return true;
        }

        var matches = ModLoader.Mods
            .Where(mod =>
                string.Equals(mod.DisplayNameClean, query, StringComparison.CurrentCultureIgnoreCase))
            .ToArray();
        if (matches.Length == 0)
        {
            matches = ModLoader.Mods
                .Where(mod =>
                    mod.Name.Contains(query, StringComparison.OrdinalIgnoreCase)
                    || mod.DisplayNameClean.Contains(
                        query,
                        StringComparison.CurrentCultureIgnoreCase))
                .ToArray();
        }

        if (matches.Length == 1)
        {
            targetMod = matches[0];
            error = string.Empty;
            return true;
        }

        targetMod = null!;
        error = matches.Length == 0
            ? $"No loaded mod matches '{query}'. You can use its visible or internal name."
            : $"More than one loaded mod matches '{query}': "
              + string.Join(", ", matches.Select(static mod => $"{mod.DisplayNameClean} ({mod.Name})"));
        return false;
    }

    private static Mod[] ResolveTransitiveDependencies(Mod targetMod)
    {
        var loadedByAssembly = ModLoader.Mods
            .Where(static mod => mod.Code is not null)
            .GroupBy(static mod => mod.Code.GetName().Name ?? mod.Name, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(static group => group.Key, static group => group.First(), StringComparer.OrdinalIgnoreCase);
        var result = new Dictionary<string, Mod>(StringComparer.OrdinalIgnoreCase);
        var pending = new Queue<Mod>();
        pending.Enqueue(targetMod);
        while (pending.TryDequeue(out var mod))
        {
            if (!result.TryAdd(mod.Name, mod) || mod.Code is null)
            {
                continue;
            }

            foreach (var reference in mod.Code.GetReferencedAssemblies())
            {
                if (reference.Name is not null
                    && loadedByAssembly.TryGetValue(reference.Name, out var dependency)
                    && !result.ContainsKey(dependency.Name))
                {
                    pending.Enqueue(dependency);
                }
            }
        }

        return result.Values
            .Where(static mod => !mod.Name.Equals("ModLoader", StringComparison.OrdinalIgnoreCase))
            .OrderBy(static mod => mod.Name, StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    private static void WriteAtomically(string path, string contents)
    {
        var temporaryPath = $"{path}.{Guid.NewGuid():N}.tmp";
        try
        {
            File.WriteAllText(temporaryPath, contents);
            File.Move(temporaryPath, path, overwrite: true);
        }
        finally
        {
            if (File.Exists(temporaryPath))
            {
                File.Delete(temporaryPath);
            }
        }
    }

    private static void CreateSupportTemplateIfMissing(
        string directory,
        Mod targetMod,
        Mod[] dependencyMods,
        JournalProfile progressionTemplate,
        string profileId)
    {
        var path = Path.Combine(directory, "support.json");
        if (File.Exists(path))
        {
            return;
        }

        var template = new
        {
            format = "ProgressionJournalModSupport",
            version = 1,
            targetMod = targetMod.Name,
            id = profileId,
            name = new Dictionary<string, string>
            {
                ["en-US"] = $"{targetMod.DisplayName} progression",
                ["ru-RU"] = $"Прогрессия {targetMod.DisplayName}"
            },
            profileVersion = targetMod.Version.ToString(),
            requiredMods = dependencyMods
                .Where(mod => !mod.Name.Equals(targetMod.Name, StringComparison.OrdinalIgnoreCase))
                .Prepend(targetMod)
                .Select(static mod => new SnapshotMod(
                    mod.Name,
                    mod.Version.ToString())),
            contentMods = dependencyMods.Select(static mod => mod.Name).ToArray(),
            classes = progressionTemplate.Document.Classes,
            initialStations = new[]
            {
                "Terraria/WorkBenches",
                "Terraria/Furnaces",
                "Terraria/Anvils",
                "Terraria/Bottles"
            },
            stages = progressionTemplate.Document.Stages
        };
        WriteAtomically(path, JsonSerializer.Serialize(template, SnapshotJsonOptions));
    }

    private static SnapshotItem CreateItem(int itemId)
    {
        var item = ContentSamples.ItemsByType[itemId];
        return new SnapshotItem(
            GetItemReference(itemId),
            item.HoverName,
            GetEnglishItemName(itemId),
            item.DamageType?.FullName ?? string.Empty,
            item.damage,
            item.defense,
            item.headSlot,
            item.bodySlot,
            item.legSlot,
            item.accessory,
            item.vanity,
            item.ammo,
            item.useAmmo,
            item.buffType,
            item.buffTime,
            item.consumable,
            item.potion,
            item.healLife,
            item.healMana,
            ItemID.Sets.IsFood[itemId],
            item.buffType > 0 && BuffID.Sets.IsAFlaskBuff[item.buffType],
            item.maxStack,
            item.createTile,
            GetPlacedTileReference(item.createTile),
            item.createWall,
            item.pick,
            item.axe,
            item.hammer,
            item.mountType,
            item.shoot,
            item.sentry,
            item.ModItem?.GetType().Namespace ?? string.Empty,
            GetClassEffects(item));
    }

    private static List<string> CreateKnownSourceItems(HashSet<int> includedItems)
    {
        return JournalExactDropCatalog.GetAllSources()
            .Select(static source => source.TargetItemId)
            .Concat(JournalExactShopCatalog.GetAllSources()
                .Select(static source => source.TargetItemId))
            .Concat(JournalLegacyDirectDropAnalyzer.GetAllNpcDrops()
                .Select(static source => source.TargetItemId))
            .Concat(JournalLegacyDirectDropAnalyzer.GetAllItemDrops()
                .Select(static source => source.TargetItemId))
            .Concat(JournalLegacyDirectDropAnalyzer.GetAllTileDrops()
                .Select(static source => source.TargetItemId))
            .Where(includedItems.Contains)
            .Select(GetItemReference)
            .Concat(JournalContainerLootCatalog.GetAllDrops()
                .Where(source => includedItems.Contains(source.TargetItemId))
                .Select(static source => source.TargetItem))
            .Distinct(StringComparer.Ordinal)
            .OrderBy(static item => item, StringComparer.Ordinal)
            .ToList();
    }

    private static string GetEnglishItemName(int itemId)
    {
        if (ItemLoader.GetItem(itemId) is not null)
        {
            return string.Empty;
        }

        var internalName = ItemID.Search.GetName(itemId);
        return internalName is not null
            && EnglishVanillaItemNames.Value.TryGetValue(internalName, out var name)
            ? name
            : string.Empty;
    }

    private static readonly Lazy<Dictionary<string, string>> EnglishVanillaItemNames =
        new(LoadEnglishVanillaItemNames);

    private static Dictionary<string, string> LoadEnglishVanillaItemNames()
    {
        const string resourceName = "Terraria.Localization.Content.en_US.Items.json";
        using var stream = typeof(Main).Assembly.GetManifestResourceStream(resourceName);
        if (stream is null)
        {
            return new Dictionary<string, string>();
        }

        using var document = JsonDocument.Parse(stream, new JsonDocumentOptions
        {
            AllowTrailingCommas = true
        });
        if (!document.RootElement.TryGetProperty("ItemName", out var itemNames))
        {
            return new Dictionary<string, string>();
        }

        var result = new Dictionary<string, string>(StringComparer.Ordinal);
        // ReSharper disable once LoopCanBePartlyConvertedToQuery
        foreach (var property in itemNames.EnumerateObject())
        {
            if (property.Value.ValueKind != JsonValueKind.String)
            {
                continue;
            }

            result[property.Name] = property.Value.GetString() ?? string.Empty;
        }

        return result;
    }

    private static List<SnapshotClassEffect> GetClassEffects(Item sourceItem)
    {
        if (sourceItem is { accessory: false, headSlot: < 0, bodySlot: < 0, legSlot: < 0 })
        {
            return sourceItem is { damage: > 0, ModItem: not null }
                   && IsDefaultDamageClass(sourceItem.DamageType)
                ? GetDefaultDamageWeaponClassEffects(sourceItem.ModItem)
                : [];
        }

        try
        {
            using var worldStateIsolation = new JournalWorldStateIsolation();
            JournalWorldStateIsolation.ApplyNeutralBaseline();
            var baseline = CreateEffectProbePlayer();
            var equipped = CreateEffectProbePlayer();
            var item = sourceItem.Clone();
            var previousRandom = Main.rand;

            try
            {
                RunEffectProbe(baseline, item: null);
                RunEffectProbe(equipped, item);
            }
            finally
            {
                Main.rand = previousRandom;
            }

            return EnumerateDamageClasses()
                .Select(damageClass => CreateClassEffect(damageClass, baseline, equipped))
                .OfType<SnapshotClassEffect>()
                .ToList();
        }
        catch (Exception exception)
        {
            LogDebug($"Failed to inspect class effects for item {sourceItem.type}.", exception);
            return [];
        }
    }

    private static List<SnapshotClassEffect> GetDefaultDamageWeaponClassEffects(ModItem modItem)
    {
        var hooks = new Dictionary<string, (bool Damage, bool Crit, bool Knockback)>(StringComparer.Ordinal)
        {
            [nameof(ModItem.ModifyWeaponDamage)] = (true, false, false),
            [nameof(ModItem.ModifyWeaponCrit)] = (false, true, false),
            [nameof(ModItem.ModifyWeaponKnockback)] = (false, false, true)
        };
        var effects = new Dictionary<string, SnapshotClassEffect>(StringComparer.Ordinal);
        foreach (var method in modItem.GetType().GetMethods(
                     BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly))
        {
            if (!hooks.TryGetValue(method.Name, out var hook))
            {
                continue;
            }

            foreach (var damageClassReference in JournalLegacyDirectDropAnalyzer.GetReferencedMembers(method)
                         .OfType<MethodInfo>()
                         .Select(TryResolveReferencedDamageClassReference)
                         .OfType<string>()
                         .Distinct(StringComparer.Ordinal))
            {
                effects.TryGetValue(damageClassReference, out var existing);
                effects[damageClassReference] = new SnapshotClassEffect(
                    damageClassReference,
                    hook.Damage || existing?.Damage == true,
                    hook.Crit || existing?.Crit == true,
                    AttackSpeed: false,
                    ArmorPenetration: false,
                    hook.Knockback || existing?.Knockback == true);
            }
        }

        return effects.Values.ToList();
    }

    private static bool IsDefaultDamageClass(DamageClass damageClass)
    {
        return string.Equals(damageClass.FullName, DamageClass.Default.FullName, StringComparison.Ordinal)
            || string.Equals(
                damageClass.GetType().FullName,
                DamageClass.Default.GetType().FullName,
                StringComparison.Ordinal);
    }

    private static string? TryResolveReferencedDamageClassReference(MethodInfo method)
    {
        try
        {
            if (string.Equals(
                    method.DeclaringType?.FullName,
                    typeof(DamageClass).FullName,
                    StringComparison.Ordinal)
                && method.IsSpecialName
                && method.Name.StartsWith("get_", StringComparison.Ordinal)
                && method.GetParameters().Length == 0)
            {
                var property = typeof(DamageClass).GetProperty(
                    method.Name["get_".Length..],
                    BindingFlags.Public | BindingFlags.Static);
                return property?.GetValue(null) is DamageClass damageClass
                    ? damageClass.FullName
                    : null;
            }

            if (!string.Equals(
                    method.DeclaringType?.FullName,
                    typeof(ModContent).FullName,
                    StringComparison.Ordinal)
                || !method.IsGenericMethod
                || !string.Equals(method.Name, nameof(ModContent.GetInstance), StringComparison.Ordinal)
                || method.GetParameters().Length != 0
                || method.GetGenericArguments() is not [var damageClassType]
                || !typeof(DamageClass).IsAssignableFrom(damageClassType))
            {
                return null;
            }

            return EnumerateDamageClasses()
                .FirstOrDefault(damageClass => string.Equals(
                    damageClass.GetType().FullName,
                    damageClassType.FullName,
                    StringComparison.Ordinal))
                ?.FullName;
        }
        catch (Exception exception)
        {
            LogDebug($"Failed to resolve referenced damage class from {method}.", exception);
            return null;
        }
    }

    private static SnapshotClassEffect? CreateClassEffect(DamageClass damageClass, Player baseline, Player equipped)
    {
        var damage = !StatModifierEquals(
            baseline.GetDamage(damageClass),
            equipped.GetDamage(damageClass));
        var crit = !NearlyEqual(
            baseline.GetCritChance(damageClass),
            equipped.GetCritChance(damageClass));
        var attackSpeed = !NearlyEqual(
            baseline.GetAttackSpeed(damageClass),
            equipped.GetAttackSpeed(damageClass));
        var armorPenetration = !NearlyEqual(
            baseline.GetArmorPenetration(damageClass),
            equipped.GetArmorPenetration(damageClass));
        var knockback = !StatModifierEquals(
            baseline.GetKnockback(damageClass),
            equipped.GetKnockback(damageClass));

        return damage || crit || attackSpeed || armorPenetration || knockback
            ? new SnapshotClassEffect(
                damageClass.FullName,
                damage,
                crit,
                attackSpeed,
                armorPenetration,
                knockback)
            : null;
    }

    private static Player CreateEffectProbePlayer()
    {
        var player = new Player
        {
            whoAmI = Main.myPlayer,
            active = true,
            dead = false
        };
        PlayerLoaderSetupPlayerMethod?.Invoke(null, [player]);
        player.ResetEffects();
        return player;
    }

    private static void RunEffectProbe(Player player, Item? item)
    {
        var playerIndex = Main.myPlayer;
        var previousPlayer = Main.player[playerIndex];
        player.whoAmI = playerIndex;
        Main.player[playerIndex] = player;
        try
        {
            if (item is not null)
            {
                player.armor[GetProbeEquipmentSlot(item)] = item;
            }

            Main.rand = new UnifiedRandom(0);
            for (var tick = 0; tick < 2; tick++)
            {
                player.ResetEffects();
                player.UpdateEquips(playerIndex);
                PlayerLoader.PostUpdateEquips(player);
                PlayerLoader.PostUpdateMiscEffects(player);
            }

            player.active = true;
            player.dead = false;
        }
        finally
        {
            Main.player[playerIndex] = previousPlayer;
        }
    }

    private static int GetProbeEquipmentSlot(Item item) => item switch
    {
        { headSlot: >= 0 } => 0,
        { bodySlot: >= 0 } => 1,
        { legSlot: >= 0 } => 2,
        _ => 3
    };

    private static IEnumerable<DamageClass> EnumerateDamageClasses()
    {
        for (var type = 0; type < DamageClassLoader.DamageClassCount; type++)
        {
            var damageClass = DamageClassLoader.GetDamageClass(type);
            if (damageClass is null)
            {
                continue;
            }

            yield return damageClass;
        }
    }

    private static List<SnapshotVanillaItemClassification> CreateVanillaItemClassifications()
    {
        return JournalRepository.GetAllVanillaEntries()
            .SelectMany(entry => entry.ItemIds
                .Where(static itemId => itemId > 0 && itemId < ItemID.Count)
                .Select(itemId => new
                {
                    ItemId = itemId,
                    entry.Category,
                    Classes = entry.ClassIds
                }))
            .GroupBy(static value => value.ItemId)
            .Select(group => new SnapshotVanillaItemClassification(
                GetItemReference(group.Key),
                group.Select(static value => value.Category.ToString()).First(),
                group.SelectMany(static value => value.Classes)
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .Order(StringComparer.OrdinalIgnoreCase)
                    .ToList()))
            .OrderBy(static value => value.Item, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    private static List<SnapshotVanillaBuffClassification> CreateVanillaBuffClassifications()
    {
        string[] standardClassIds =
        [
            JournalClassIds.Melee,
            JournalClassIds.Ranged,
            JournalClassIds.Magic,
            JournalClassIds.Summoner
        ];

        return JournalRepository.GetAllVanillaCombatBuffEntries()
            .SelectMany(entry => entry.ItemGroups
                .SelectMany(static group => group.ItemIds)
                .Where(static itemId => itemId > ItemID.None && itemId < ItemID.Count)
                .Select(itemId => new SnapshotVanillaBuffClassification(
                    GetItemReference(itemId),
                    entry.Category.ToString(),
                    standardClassIds.Where(entry.AppliesToClass).ToList(),
                    entry.IsClassSpecific)))
            .GroupBy(static value => value.Item)
            .Select(static group => group.First())
            .OrderBy(static value => value.Item, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    private static bool StatModifierEquals(StatModifier left, StatModifier right)
    {
        return NearlyEqual(left.Base, right.Base)
            && NearlyEqual(left.Additive, right.Additive)
            && NearlyEqual(left.Multiplicative, right.Multiplicative)
            && NearlyEqual(left.Flat, right.Flat);
    }

    private static bool NearlyEqual(float left, float right) => MathF.Abs(left - right) < 0.0001f;

    private static SnapshotNpc CreateNpc(int npcId)
    {
        var npc = ContentSamples.NpcsByNetId[npcId];
        var headSlot = npcId < NPCID.Sets.BossHeadTextures.Length
            ? NPCID.Sets.BossHeadTextures[npcId]
            : -1;
        return new SnapshotNpc(
            GetNpcReference(npcId),
            npc.FullName,
            npc.boss,
            headSlot);
    }

    private static List<SnapshotRecipe> CreateRecipes(
        HashSet<int> includedItems,
        HashSet<string> includedMods)
    {
        List<SnapshotRecipe> recipes = [];
        for (var recipeIndex = 0; recipeIndex < Recipe.numRecipes; recipeIndex++)
        {
            var recipe = Main.recipe[recipeIndex];
            if (recipe is null || recipe.Disabled || !includedItems.Contains(recipe.createItem.type))
            {
                continue;
            }

            var result = new SnapshotRecipe(
                GetItemReference(recipe.createItem.type),
                recipe.createItem.stack,
                recipe.requiredItem
                    .Where(static item => item is not null && !item.IsAir)
                    .Select(static item => new SnapshotStack(GetItemReference(item.type), item.stack))
                    .ToList(),
                recipe.requiredTile.Select(GetTileReference).ToList(),
                recipe.Conditions.Select(CreateCondition).ToList());
            if (result.Ingredients.All(stack => ReferenceIsIncluded(stack.Item, includedMods))
                && result.Stations.All(station => ReferenceIsIncluded(station, includedMods)))
            {
                recipes.Add(result);
            }
        }

        AppendExactRecipes(recipes, includedItems);
        return recipes;
    }

    private static void AppendExactRecipes(
        List<SnapshotRecipe> recipes,
        HashSet<int> includedItems)
    {
        if (!ModContent.TryFind<ModItem>(
                "AAModClassic/ZeroAwakenedBox",
                out var result)
            || !ModContent.TryFind<ModItem>("AAModClassic/ZeroBox", out var zeroBox)
            || !ModContent.TryFind<ModItem>("AAModClassic/BrokenCode", out var brokenCode)
            || !includedItems.Contains(result.Type)
            || !includedItems.Contains(zeroBox.Type)
            || !includedItems.Contains(brokenCode.Type))
        {
            return;
        }

        // AA checks Main.expertMode before registration, so the registered recipe lacks this condition.
        var expertMode = new SnapshotCondition(
            "Terraria.GameContent.ItemDropRules.Conditions+IsExpert",
            Language.GetTextValue("Mods.ProgressionJournal.UI.SelectedItemExpertModeCondition"));
        var sawmill = GetTileReference(TileID.Sawmill);
        List<SnapshotStack> ingredients =
        [
            new(GetItemReference(ItemID.MusicBox), 1),
            new(zeroBox.FullName, 1),
            new(brokenCode.FullName, 1)
        ];

        var existing = recipes
            .Where(recipe => recipe.Result.Equals(result.FullName, StringComparison.OrdinalIgnoreCase))
            .ToArray();
        if (existing.Length == 0)
        {
            recipes.Add(new SnapshotRecipe(result.FullName, 1, ingredients, [sawmill], [expertMode]));
            return;
        }

        foreach (var recipe in existing)
        {
            if (recipe is not { ResultStack: 1, Stations: [var station] }
                || station != sawmill
                || recipe.Ingredients.Count != ingredients.Count
                || !ingredients.TrueForAll(recipe.Ingredients.Contains)
                || recipe.Conditions.Any(condition => condition.Type == expertMode.Type))
            {
                continue;
            }

            recipe.Conditions.Add(expertMode);
        }
    }

    private static List<SnapshotShimmerTransform> CreateShimmerTransforms(HashSet<int> includedItems)
    {
        List<SnapshotShimmerTransform> transforms = [];
        transforms.AddRange(from inputItemId in includedItems let outputItemId = ItemID.Sets.ShimmerTransformToItem[inputItemId] where outputItemId > ItemID.None && outputItemId != inputItemId && includedItems.Contains(outputItemId) select new SnapshotShimmerTransform(GetItemReference(inputItemId), GetItemReference(outputItemId)));

        return transforms
            .OrderBy(static transform => transform.Input, StringComparer.OrdinalIgnoreCase)
            .ThenBy(static transform => transform.Output, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    private static List<string> CreateStartingItems(HashSet<int> includedItems)
    {
        var player = CreateEffectProbePlayer();
        return PlayerLoader.GetStartingItems(player, [])
            .Where(item => item is not null && !item.IsAir && includedItems.Contains(item.type))
            .Select(static item => GetItemReference(item.type))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(static item => item, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    private static SnapshotCondition CreateCondition(object? condition)
    {
        return CreateCondition(condition, new HashSet<object>(ReferenceEqualityComparer.Instance));
    }

    private static SnapshotCondition CreateCondition(
        object? condition,
        HashSet<object> ancestors)
    {
        if (condition is null)
        {
            return new SnapshotCondition(string.Empty, string.Empty);
        }

        var localizedDescription = condition is Condition runtimeCondition
            ? runtimeCondition.Description
            : GetReflectedLocalizedText(condition);
        var description = condition is IProvideItemConditionDescription provider
            ? provider.GetConditionDescription()
            : localizedDescription?.Value ?? GetReflectedConditionDescription(condition);
        var nestedConditions = ancestors.Add(condition)
            ? GetNestedDropConditions(condition)
                .Select(nestedCondition => CreateCondition(nestedCondition, ancestors))
                .ToList()
            : [];
        ancestors.Remove(condition);
        return new SnapshotCondition(
            condition.GetType().FullName ?? condition.GetType().Name,
            description,
            localizedDescription?.Key ?? string.Empty,
            CreateConditionFacts(condition, localizedDescription),
            GetConditionCombination(condition, nestedConditions.Count),
            nestedConditions.Count > 0 ? nestedConditions : null);
    }

    private static IEnumerable<object> GetNestedDropConditions(object condition)
    {
        var type = condition.GetType();
        var values = type
            .GetFields(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance)
            .Where(static field => !field.IsStatic)
            .Select(field => TryReadMemberValue(
                () => field.GetValue(condition),
                $"field {type.FullName}.{field.Name}"))
            .Concat(type
                .GetProperties(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance)
                .Where(static property => property.GetIndexParameters().Length == 0
                    && property.GetMethod is not null
                    && !property.GetMethod.IsStatic)
                .Select(property => TryReadMemberValue(
                    () => property.GetValue(condition),
                    $"property {type.FullName}.{property.Name}")));

        return values
            .SelectMany(EnumerateDropConditions)
            .Where(value => !ReferenceEquals(value, condition))
            .Distinct(ReferenceEqualityComparer.Instance);
    }

    private static object? TryReadMemberValue(Func<object?> read, string memberName)
    {
        try
        {
            return read();
        }
        catch (Exception exception)
        {
            LogDebug($"Failed to inspect nested drop-condition {memberName}.", exception);
            return null;
        }
    }

    private static IEnumerable<object> EnumerateDropConditions(object? value)
    {
        if (value is IItemDropRuleCondition condition)
        {
            yield return condition;
            yield break;
        }

        if (value is not IEnumerable values || value is string)
        {
            yield break;
        }

        foreach (var child in values)
        {
            if (child is IItemDropRuleCondition childCondition)
            {
                yield return childCondition;
            }
        }
    }

    private static string GetConditionCombination(object condition, int nestedConditionCount)
    {
        if (nestedConditionCount == 0)
        {
            return string.Empty;
        }

        var type = condition.GetType();
        var memberNames = new[] { "Mode", "Operator", "Combination" };
        foreach (var memberName in memberNames)
        {
            var field = type.GetField(
                memberName,
                BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance
                | BindingFlags.IgnoreCase);
            var property = type.GetProperty(
                memberName,
                BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance
                | BindingFlags.IgnoreCase);
            var value = field is not null
                ? TryReadMemberValue(
                    () => field.GetValue(condition),
                    $"field {type.FullName}.{field.Name}")
                : property is { GetMethod: not null } && property.GetIndexParameters().Length == 0
                    ? TryReadMemberValue(
                        () => property.GetValue(condition),
                        $"property {type.FullName}.{property.Name}")
                    : null;
            var text = value?.ToString() ?? string.Empty;
            if (text.Contains("All", StringComparison.OrdinalIgnoreCase))
            {
                return "all";
            }

            if (text.Contains("Any", StringComparison.OrdinalIgnoreCase)
                || text.Contains("One", StringComparison.OrdinalIgnoreCase))
            {
                return "any";
            }
        }

        return string.Empty;
    }

    private static LocalizedText? GetReflectedLocalizedText(object condition)
    {
        return condition.GetType()
            .GetProperty("Description", BindingFlags.Public | BindingFlags.Instance)
            ?.GetValue(condition) as LocalizedText;
    }

    private static List<SnapshotConditionFact> CreateConditionFacts(
        object condition,
        LocalizedText? description)
    {
        List<SnapshotConditionFact> facts = [];
        if (description?.Key == "Conditions.PlayerCarriesItem")
        {
            foreach (var argument in description.BoundArgs)
            {
                switch (argument)
                {
                    case LocalizedText itemName
                        when ItemReferencesByLocalizationKey.TryGetValue(itemName.Key, out var itemReference):
                        facts.Add(new SnapshotConditionFact("item-owned", itemReference));
                        break;
                    case int itemId and > ItemID.None when itemId < ItemLoader.ItemCount:
                        facts.Add(new SnapshotConditionFact("item-owned", GetItemReference(itemId)));
                        break;
                }
            }
        }

        facts.AddRange(condition.GetType()
            .GetFields(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance)
            .Where(static field => !field.IsStatic && field.FieldType.IsEnum)
            .Select(field => new
            {
                Field = field,
                Value = TryReadMemberValue(
                    () => field.GetValue(condition),
                    $"field {condition.GetType().FullName}.{field.Name}")
            })
            .Where(static value => IsEnvironmentMember(value.Field))
            .Select(static value => NormalizeEnvironmentValue(value.Value?.ToString() ?? string.Empty))
            .Where(ProgressionNeutralEnvironmentValues.Contains)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Select(static value => new SnapshotConditionFact("environment", value)));
        return facts;
    }

    private static bool IsEnvironmentMember(FieldInfo field)
    {
        return field.Name.Contains("biome", StringComparison.OrdinalIgnoreCase)
            || field.Name.Contains("environment", StringComparison.OrdinalIgnoreCase)
            || field.Name.Contains("zone", StringComparison.OrdinalIgnoreCase)
            || field.FieldType.Name.Contains("biome", StringComparison.OrdinalIgnoreCase)
            || field.FieldType.Name.Contains("environment", StringComparison.OrdinalIgnoreCase)
            || field.FieldType.Name.Contains("zone", StringComparison.OrdinalIgnoreCase);
    }

    private static string NormalizeEnvironmentValue(string value)
    {
        var normalized = value;
        if (normalized.StartsWith("In", StringComparison.OrdinalIgnoreCase))
        {
            normalized = normalized[2..];
        }

        if (normalized.EndsWith("Zone", StringComparison.OrdinalIgnoreCase))
        {
            normalized = normalized[..^4];
        }

        if (normalized.EndsWith("Height", StringComparison.OrdinalIgnoreCase))
        {
            normalized = normalized[..^6];
        }

        return normalized;
    }

    private static Dictionary<string, string> BuildItemReferencesByLocalizationKey(
        IEnumerable<int> itemIds)
    {
        return itemIds
            .Select(itemId => new
            {
                Key = Lang.GetItemName(itemId).Key,
                Reference = GetItemReference(itemId)
            })
            .Where(static value => !string.IsNullOrWhiteSpace(value.Key))
            .GroupBy(static value => value.Key, StringComparer.Ordinal)
            // Ambiguous localization keys are deliberately omitted: unresolved
            // evidence is safer than binding the condition to the wrong item.
            .Where(static group => group
                .Select(static value => value.Reference)
                .Distinct(StringComparer.Ordinal)
                .Count() == 1)
            .ToDictionary(
                static group => group.Key,
                static group => group.First().Reference,
                StringComparer.Ordinal);
    }

    private static string GetReflectedConditionDescription(object condition)
    {
        var property = condition.GetType().GetProperty("Description", BindingFlags.Public | BindingFlags.Instance);
        var value = property?.GetValue(condition);
        if (value is string text)
        {
            return text;
        }

        var localizedValue = value?.GetType().GetProperty("Value", BindingFlags.Public | BindingFlags.Instance)
            ?.GetValue(value) as string;
        return localizedValue ?? value?.ToString() ?? string.Empty;
    }

    private static IEnumerable<object?> EnumerateObjects<T>(IEnumerable<T>? values)
    {
        if (values is null)
        {
            yield break;
        }

        foreach (var value in values)
        {
            yield return value;
        }
    }

    private static string GetItemReference(int itemId)
    {
        var modItem = ItemLoader.GetItem(itemId);
        return modItem is null
            ? $"Terraria/{ItemID.Search.GetName(itemId)}"
            : $"{modItem.Mod.Name}/{modItem.Name}";
    }

    private static string GetNpcReference(int npcId)
    {
        var modNpc = NPCLoader.GetNPC(npcId);
        return modNpc is null
            ? $"Terraria/{NPCID.Search.GetName(npcId)}"
            : $"{modNpc.Mod.Name}/{modNpc.Name}";
    }

    private static string GetTileReference(int tileId)
    {
        var modTile = TileLoader.GetTile(tileId);
        return modTile is null
            ? $"Terraria/{TileID.Search.GetName(tileId)}"
            : $"{modTile.Mod.Name}/{modTile.Name}";
    }

    private static string GetPlacedTileReference(int tileId)
    {
        return tileId < 0 ? string.Empty : GetTileReference(tileId);
    }

    private static string GetItemModName(int itemId) => ItemLoader.GetItem(itemId)?.Mod.Name ?? "Terraria";

    private static string GetNpcModName(int npcId) => NPCLoader.GetNPC(npcId)?.Mod.Name ?? "Terraria";

    private static bool ReferenceIsIncluded(string reference, HashSet<string> includedMods)
    {
        var separator = reference.IndexOf('/');
        return separator > 0 && includedMods.Contains(reference[..separator]);
    }

    private static void LogDebug(string message, Exception exception)
    {
        ProgressionJournal.Instance?.Logger.Debug($"{message}{Environment.NewLine}{exception}");
    }

}

public sealed class ProgressionSnapshot
{
    public string Format { get; set; } = "ProgressionJournalSnapshot";
    public int Version { get; set; } = 12;
    public string GeneratedAtUtc { get; set; } = string.Empty;
    public string TargetMod { get; set; } = string.Empty;
    public string ProfileId { get; set; } = string.Empty;
    public List<string> ContentMods { get; init; } = [];
    public List<SnapshotMod> Mods { get; set; } = [];
    public List<SnapshotMod> EnvironmentMods { get; set; } = [];
    public List<SnapshotItem> Items { get; set; } = [];
    public List<SnapshotNpc> Npcs { get; set; } = [];
    public List<SnapshotRecipe> Recipes { get; set; } = [];
    public List<SnapshotShimmerTransform> ShimmerTransforms { get; set; } = [];
    public List<string> StartingItems { get; set; } = [];
    public List<string> KnownSourceItems { get; set; } = [];
    public List<SnapshotDrop> Drops { get; set; } = [];
    public List<SnapshotShop> Shops { get; set; } = [];
    public List<SnapshotFishingCatch> Fishing { get; set; } = [];
    public List<SnapshotNpcAvailability> NpcAvailability { get; set; } = [];
    public SnapshotNpcSpawnProbe NpcSpawnProbe { get; set; } =
        new(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, [], [], [], []);
    public List<SnapshotVanillaItemClassification> VanillaItemClassifications { get; set; } = [];
    public List<SnapshotVanillaBuffClassification> VanillaBuffClassifications { get; set; } = [];
}

public sealed record SnapshotMod(string Name, string Version);
public sealed record SnapshotVanillaItemClassification(
    string Item,
    string Category,
    List<string> Classes);
public sealed record SnapshotVanillaBuffClassification(
    string Item,
    string Category,
    List<string> Classes,
    bool IsClassSpecific);
public sealed record SnapshotItem(
    string Id,
    string Name,
    string EnglishName,
    string DamageClass,
    int Damage,
    int Defense,
    int HeadSlot,
    int BodySlot,
    int LegSlot,
    bool Accessory,
    bool Vanity,
    int Ammo,
    int UseAmmo,
    int BuffType,
    int BuffTime,
    bool Consumable,
    bool Potion,
    int HealLife,
    int HealMana,
    bool Food,
    bool Flask,
    int MaxStack,
    int CreateTile,
    string PlacedTile,
    int CreateWall,
    int Pick,
    int Axe,
    int Hammer,
    int MountType,
    int Shoot,
    bool Sentry,
    string SourceNamespace,
    List<SnapshotClassEffect> ClassEffects);
public sealed record SnapshotClassEffect(
    string DamageClass,
    bool Damage,
    bool Crit,
    bool AttackSpeed,
    bool ArmorPenetration,
    bool Knockback);
public sealed record SnapshotNpc(string Id, string Name, bool Boss, int BossHeadSlot);
public sealed record SnapshotStack(string Item, int Stack);
public sealed record SnapshotCondition(
    string Type,
    string Description,
    string Key = "",
    List<SnapshotConditionFact>? Facts = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    string Combination = "",
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    List<SnapshotCondition>? Conditions = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    List<JournalLocalizedText>? Args = null);
public sealed record SnapshotConditionFact(string Kind, string Item);
public sealed record SnapshotRecipe(
    string Result,
    int ResultStack,
    List<SnapshotStack> Ingredients,
    List<string> Stations,
    List<SnapshotCondition> Conditions);
public sealed record SnapshotShimmerTransform(string Input, string Output);
public sealed record SnapshotDrop(
    string SourceType,
    string Source,
    string Item,
    float Rate,
    int StackMin,
    int StackMax,
    List<SnapshotCondition> Conditions,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    string SourceDisplayName = "",
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    bool HideDropRate = false);
public sealed record SnapshotShop(
    string Npc,
    string Shop,
    string Item,
    List<SnapshotCondition> Conditions,
    bool Observed,
    int EarliestStageIndex,
    string EarliestStageId,
    string EarliestStageName,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    List<string>? CurrencyItems = null);
public sealed record SnapshotFishingCatch(
    string TargetType,
    string Target,
    int EarliestStageIndex,
    string EarliestStageId,
    string EarliestStageName,
    List<JournalLocalizedText> Conditions);
public sealed record SnapshotNpcAvailability(
    string Npc,
    string Kind,
    bool Observed,
    int EarliestStageIndex,
    string EarliestStageId,
    string EarliestStageName,
    List<string> Conditions,
    List<string> EventCategories);
public sealed record SnapshotNpcSpawnProbe(
    int Observed,
    int Total,
    int RawObserved,
    int Candidates,
    int ModNpcTemplates,
    int Contexts,
    int RateBlocked,
    int PositiveSpawnChance,
    int ChosenSpawn,
    int FullSpawn,
    int FullSpawnContexts,
    int FullSpawnAttempts,
    int FullSpawnSuccessfulAttempts,
    int FullSpawnedNpcInstances,
    List<SnapshotNpcFullSpawnContext> FullSpawnContextDetails,
    List<int> GameModes,
    List<string> WorldScenarios,
    List<string> Failures);
public sealed record SnapshotNpcFullSpawnContext(
    int StageIndex,
    string Environment,
    int Depth,
    string Event,
    bool Water,
    bool PlayerSafe,
    bool PlayerInTown,
    int Attempts,
    int SuccessfulAttempts,
    int SpawnedNpcInstances,
    float NearbyActiveNpcs,
    float TownNpcs,
    int MinimumSpawnRate,
    int MaximumSpawnRate,
    int MinimumMaxSpawns,
    int MaximumMaxSpawns,
    bool JourneyMode,
    bool JourneySpawnsDisabled,
    float JourneySpawnRateMultiplier,
    List<string> SpawnRateHookTrace,
    List<string> SpawnedNpcs);
