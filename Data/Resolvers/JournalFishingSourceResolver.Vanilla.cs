using Terraria;
using Terraria.DataStructures;
using Terraria.ID;
using Terraria.Utilities;

namespace ProgressionJournal.Data.Resolvers;

internal static partial class JournalFishingSourceResolver
{
    private delegate void RollVanillaItem(ref FishingAttempt attempt);

    internal static Dictionary<int, JournalLocalizedText[]> BuildVanillaConditions()
    {
        var sources = new Dictionary<int, JournalLocalizedText[]>();
        foreach (var questFish in Main.anglerQuestItemNetIDs ?? [])
        {
            if (questFish > ItemID.None && questFish < ItemID.Count)
            {
                sources[questFish] = [JournalLocalizedText.FromKey("Mods.ProgressionJournal.UI.FishingAnglerQuestCondition")];
            }
        }

        var environments = CreateVanillaEnvironments();
        var worlds = CreateVanillaWorlds();
        var results = new Dictionary<int, HashSet<ProbeContext>>();
        try
        {
            CollectVanillaCatches(environments, worlds, results);
        }
        catch (Exception exception)
        {
            LogDebugOnce("vanilla-item-roll", "Failed to prepare vanilla fishing sources.", exception);
            return sources;
        }

        foreach (var (itemId, contexts) in results)
        {
            var conditions = BuildLocationConditions(environments, contexts);
            var observed = contexts.Select(context => worlds[context.WorldIndex]).Distinct().ToArray();
            AppendWorldConditions(conditions, observed);
            if (observed.All(static world => !world.CombatBookUsed))
            {
                conditions.Add(JournalLocalizedText.FromKey("Mods.ProgressionJournal.UI.FishingWorldCombatBookUnused"));
            }

            sources[itemId] = conditions.ToArray();
        }

        return sources;
    }

    // The vanilla item roll only needs the bobber owner's zones and a few world flags.
    // Use a temporary player during setup, without running mod hooks or loading a world.
    private static void CollectVanillaCatches(
        List<ProbeEnvironment> environments,
        ProbeWorld[] worlds,
        Dictionary<int, HashSet<ProbeContext>> results)
    {
        var owner = Math.Min(Main.maxPlayers, Main.player.Length - 1);
        var previousPlayer = Main.player[owner];
        var previousRandom = Main.rand;
        var previousWorld = new ProbeWorld(Main.hardMode, Main.bloodMoon, Main.dayTime,
            NPC.downedBoss3, NPC.combatBookWasUsed, Remix: Main.remixWorld, NotTheBees: Main.notTheBeesWorld);
        try
        {
            Main.rand = new UnifiedRandom(0);
            var bobber = new Projectile { owner = owner };
            var roll = GetRollItemDropMethod()?.CreateDelegate<RollVanillaItem>(bobber)
                ?? throw new MissingMethodException(nameof(Projectile), "FishingCheck_RollItemDrop");
            var player = new Player { whoAmI = owner };
            Main.player[owner] = player;
            var caught = new HashSet<int>();
            for (var biome = 0; biome < environments.Count; biome++)
            {
                var environment = environments[biome];
                ResetVanillaBiomes(player);
                environment.ApplyVanillaBiome(player);
                for (var worldIndex = 0; worldIndex < worlds.Length; worldIndex++)
                {
                    ApplyVanillaFishingWorld(worlds[worldIndex]);
                    for (var depth = 0; depth < DepthLocalizationKeys.Length; depth++)
                    {
                        for (var liquid = ProbeLiquid.Water; liquid <= ProbeLiquid.Honey; liquid++)
                        {
                            var context = new ProbeContext(liquid, biome, depth, worldIndex, 0, 0);
                            RollVanillaCatches(roll, context, environment.IsOcean, caught, results);
                            if (environment.IsOcean)
                            {
                                RollVanillaCatches(roll, context with { RightShore = true }, true, caught, results);
                            }
                        }
                    }
                }
            }
        }
        finally
        {
            Main.player[owner] = previousPlayer;
            Main.rand = previousRandom;
            ApplyVanillaFishingWorld(previousWorld);
        }
    }

    private static ProbeWorld[] CreateVanillaWorlds()
    {
        bool[] states = [false, true];
        var times = new[] { (Day: true, BloodMoon: false), (Day: false, BloodMoon: false), (Day: false, BloodMoon: true) };
        return (from hardmode in states
                from downedSkeletron in states
                from used in states
                from time in times
                select new ProbeWorld(hardmode, time.BloodMoon, time.Day, downedSkeletron, used)).ToArray();
    }

    private static void ApplyVanillaFishingWorld(ProbeWorld world)
    {
        Main.hardMode = world.Hardmode;
        Main.bloodMoon = world.BloodMoon;
        Main.dayTime = world.DayTime;
        Main.remixWorld = world.Remix;
        Main.notTheBeesWorld = world.NotTheBees;
        NPC.downedBoss3 = world.DownedSkeletron;
        NPC.combatBookWasUsed = world.CombatBookUsed;
    }

    private static void RollVanillaCatches(
        RollVanillaItem roll,
        ProbeContext context,
        bool ocean,
        HashSet<int> caught,
        Dictionary<int, HashSet<ProbeContext>> results)
    {
        caught.Clear();
        var template = CreateBaseAttempt(context, ocean, fishingLevel: 200);
        // Try each rarity (including no rarity flag) both with and without a crate.
        // Start every location and world state with the same random sequence.
        const int rarityCount = 6;
        Main.rand.SetSeed(0);
        for (var variant = 0; variant < 2 * rarityCount; variant++)
        {
            var rarity = variant % rarityCount;
            template.common = rarity == 0;
            template.uncommon = rarity == 1;
            template.rare = rarity == 2;
            template.veryrare = rarity == 3;
            template.legendary = rarity == 4;
            template.crate = variant >= rarityCount;
            for (var i = 0; i < DefaultRandomSeedCount; i++)
            {
                var attempt = template;
                roll(ref attempt);
                if (attempt.rolledItemDrop > ItemID.None && attempt.rolledItemDrop < ItemID.Count)
                {
                    caught.Add(attempt.rolledItemDrop);
                }
            }
        }

        foreach (var itemId in caught)
        {
            AddContext(results, itemId, context);
        }
    }
}
