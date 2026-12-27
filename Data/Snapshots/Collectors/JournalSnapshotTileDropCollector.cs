using System.Reflection;
using System.Text.RegularExpressions;
using ProgressionJournal.Commands;
using ProgressionJournal.Data.Resolvers;
using Terraria;
using Terraria.ID;
using Terraria.Localization;
using Terraria.ModLoader;
using Terraria.ObjectData;
using Terraria.Utilities;

namespace ProgressionJournal.Data.Snapshots.Collectors;

internal static class JournalSnapshotTileDropCollector
{
    private const int RandomProbeAttempts = 24;
    private const int SpecialVanillaProbeAttempts = 64;
    private const int PotProbeAttempts = 2048;
    private const int VanillaPotStyleCount = 37;

    private static readonly MethodInfo? VanillaTileDropMethod = typeof(WorldGen).GetMethod(
        "KillTile_GetItemDrops",
        BindingFlags.Static | BindingFlags.NonPublic);

    private static readonly SpawnThingsFromPotDelegate? SpawnThingsFromPot = CreatePotDropDelegate();

#pragma warning disable SYSLIB1045 // tModLoader's in-game compiler does not run the GeneratedRegex source generator.
    private static readonly Regex InternalNameWordBoundaryRegex = new(
        "(?<=[a-z])(?=[A-Z])",
        RegexOptions.Compiled);
#pragma warning restore SYSLIB1045

    public static List<SnapshotDrop> Collect(
        HashSet<int> includedItems,
        Func<int, string> getItemReference,
        Func<int, string> getTileReference,
        Action<string, Exception> logDebug)
    {
        if (Main.maxTilesX <= 0 || Main.maxTilesY <= 0)
        {
            return [];
        }

        Dictionary<(int TileType, int ItemType, string SourceName), SnapshotDrop> result = [];
        List<SnapshotDrop> legacyWorldPlacementDrops = [];
        using var worldIsolation = new JournalWorldStateIsolation();
        var index = Main.myPlayer;
        var player = Main.player[index];
        var originalDestroyObject = WorldGen.destroyObject;
        var originalNoTileActions = WorldGen.noTileActions;
        var originalShadowOrbSmashed = WorldGen.shadowOrbSmashed;
        var originalShadowOrbCount = WorldGen.shadowOrbCount;

        try
        {
            JournalWorldStateIsolation.ApplyNeutralBaseline();
            // Vanilla plants and pots inspect the nearest player's inventory and biome.
            Main.player[index] = new Player
            {
                whoAmI = index,
                active = true,
                Center = new Microsoft.Xna.Framework.Vector2(Main.spawnTileX * 16, Main.spawnTileY * 16)
            };
            ProbeRegisteredTiles(
                includedItems,
                getItemReference,
                getTileReference,
                result,
                logDebug);
            ProbeSpecialVanillaTiles(
                includedItems,
                getItemReference,
                getTileReference,
                result,
                logDebug);
            AppendLegacyRandomUpdateDrops(
                includedItems,
                getItemReference,
                getTileReference,
                result);
            legacyWorldPlacementDrops = CreateLegacyWorldTilePlacementDrops(
                getTileReference,
                result);
        }
        finally
        {
            Main.player[index] = player;
            WorldGen.destroyObject = originalDestroyObject;
            WorldGen.noTileActions = originalNoTileActions;
            WorldGen.shadowOrbSmashed = originalShadowOrbSmashed;
            WorldGen.shadowOrbCount = originalShadowOrbCount;
        }

        return result.Values
            .Concat(legacyWorldPlacementDrops)
            .OrderBy(static drop => drop.Source, StringComparer.Ordinal)
            .ThenBy(static drop => drop.Item, StringComparer.Ordinal)
            .ToList();
    }

    private static List<SnapshotDrop> CreateLegacyWorldTilePlacementDrops(
        Func<int, string> getTileReference,
        IReadOnlyDictionary<(int TileType, int ItemType, string SourceName), SnapshotDrop> tileDrops)
    {
        var profile = JournalRuntimeProgressionScenarios.CurrentProfile;
        if (profile is null)
        {
            return [];
        }

        List<SnapshotDrop> result = [];
        foreach (var placement in JournalLegacyDirectDropAnalyzer.GetAllTilePlacements()
                     .Where(static placement => placement.RequiredProgressionFlags.Length > 0))
        {
            var conditions = CreateProgressionConditions(profile, placement.RequiredProgressionFlags);
            if (conditions is null)
            {
                continue;
            }

            var source = getTileReference(placement.TargetTileType);
            result.AddRange(tileDrops.Values
                .Where(drop => drop.SourceType == "tile"
                    && drop.Source.Equals(source, StringComparison.Ordinal))
                .Select(drop => new SnapshotDrop(
                    "world",
                    source,
                    drop.Item,
                    1f,
                    drop.StackMin,
                    drop.StackMax,
                    conditions,
                    drop.SourceDisplayName,
                    HideDropRate: true)));
        }

        return result
            .DistinctBy(static drop => new
            {
                drop.Source,
                drop.Item,
                Conditions = string.Join(',', drop.Conditions.Select(static condition => condition.Key))
            })
            .ToList();
    }

    private static List<SnapshotCondition>? CreateProgressionConditions(
        JournalProfile profile,
        JournalLegacyProgressionFlag[] flags)
    {
        List<SnapshotCondition> result = [];
        foreach (var flag in flags)
        {
            var stage = profile.Stages.FirstOrDefault(stage =>
                UnlockContainsFlag(stage.Unlock, flag));
            if (stage is null)
            {
                return null;
            }

            var stageName = stage.Name.Resolve();
            result.Add(new SnapshotCondition(
                "ProgressionJournal.AfterProgression",
                Language.GetTextValue(
                    "Mods.ProgressionJournal.UI.FishingProgressionCondition",
                    stageName),
                $"ProgressionJournal.Stage.{stage.Id}"));
        }

        return result
            .DistinctBy(static condition => condition.Key)
            .ToList();
    }

    private static bool UnlockContainsFlag(
        JournalUnlockConditionDocument condition,
        JournalLegacyProgressionFlag flag)
    {
        var type = condition.Type.Trim();
        var matches = flag.Mod == "Terraria"
            ? type.Equals("vanilla-flag", StringComparison.OrdinalIgnoreCase)
                && condition.Key.Equals(flag.Key, StringComparison.OrdinalIgnoreCase)
            : type.Equals("mod-flag", StringComparison.OrdinalIgnoreCase)
                && condition.Mod.Equals(flag.Mod, StringComparison.OrdinalIgnoreCase)
                && condition.Key.Split(
                        ',',
                        StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                    .Contains(flag.Key, StringComparer.OrdinalIgnoreCase);
        return matches || condition.Conditions.Any(nested => UnlockContainsFlag(nested, flag));
    }

    private static void AppendLegacyRandomUpdateDrops(
        HashSet<int> includedItems,
        Func<int, string> getItemReference,
        Func<int, string> getTileReference,
        IDictionary<(int TileType, int ItemType, string SourceName), SnapshotDrop> result)
    {
        foreach (var drop in JournalLegacyDirectDropAnalyzer.GetAllTileDrops()
                     .Where(drop => includedItems.Contains(drop.TargetItemId)))
        {
            var key = (drop.SourceTileType, drop.TargetItemId, string.Empty);
            if (result.ContainsKey(key))
            {
                continue;
            }

            result[key] = new SnapshotDrop(
                "tile",
                getTileReference(drop.SourceTileType),
                getItemReference(drop.TargetItemId),
                drop.DropRate,
                drop.StackMin,
                drop.StackMax,
                [],
                ResolveTileName(drop.SourceTileType),
                HideDropRate: true);
        }
    }

    private static IEnumerable<(short X, short Y)> GetRegisteredFrames(int tileType, IEnumerable<int> styles)
    {
        yield return (0, 0);
        foreach (var style in styles)
        {
            var data = TileObjectData.GetTileData(tileType, style);
            if (data is null)
            {
                continue;
            }

            // Match TileObject.Place, including wrapped multi-row placement styles.
            var wrap = data.StyleWrapLimit;
            var skip = data.StyleLineSkip;
            var variants = data.SpecificRandomStyles is { Length: > 0 } specific
                ? specific
                : Enumerable.Range(0, Math.Max(1, data.RandomStyleRange));
            foreach (var variant in variants)
            {
                var index = data.CalculatePlacementStyle(style, 0, variant);
                var column = wrap > 0 ? index % wrap : index;
                var row = wrap > 0 ? index / wrap * skip : 0;
                var frameX = (data.StyleHorizontal ? column : row) * data.CoordinateFullWidth;
                var frameY = (data.StyleHorizontal ? row : column) * data.CoordinateFullHeight;
                if (frameX is >= 0 and <= short.MaxValue && frameY is >= 0 and <= short.MaxValue)
                {
                    yield return ((short)frameX, (short)frameY);
                }
            }
        }
    }

    // Natural variants are not all placeable. These are the frame ranges read by
    // WorldGen.KillTile_GetItemDrops, not a table of the items they produce.
    private static IEnumerable<(short X, short Y)> GetVanillaFrames(int type)
    {
        var columns = type switch
        {
            TileID.Books => 6,
            TileID.ExposedGems or TileID.MatureHerbs or TileID.BloomingHerbs => 7,
            TileID.Plants or TileID.CorruptPlants or TileID.HallowedPlants => 9,
            TileID.JunglePlants => 10,
            TileID.CrimsonPlants => 16,
            _ => 0
        };
        for (var column = 1; column < columns; column++)
        {
            yield return ((short)(column * 18), 0);
        }

        if (type is TileID.Traps or TileID.Cattail)
        {
            for (var row = 1; row <= 5; row++)
            {
                yield return (0, (short)(row * 18));
            }
        }
        else if (type == TileID.MinecartTrack)
        {
            // Minecart.GetTrackItem indexes the 36 track frames directly.
            for (short frame = 1; frame < 36; frame++)
            {
                yield return (frame, 0);
            }
        }
        else if (type == TileID.PalmTree)
        {
            yield return (88, 0);
        }
        else if (TileID.Sets.IsATreeTrunk[type])
        {
            yield return (22, 198);
        }
    }

    // System.HashCode is salted per process. Repeating an export must replay the same rolls.
    private static int ProbeSeed(int type, int frameX, int frameY = 0, int attempt = 0) =>
        unchecked(((type * 397 ^ frameX) * 397 ^ frameY) * 397 ^ attempt);

    private static void ProbeSample(
        TileProbeSample sample,
        HashSet<int> includedItems,
        Func<int, string> getItemReference,
        Func<int, string> getTileReference,
        IDictionary<(int TileType, int ItemType, string SourceName), SnapshotDrop> result,
        Action<string, Exception> logDebug)
    {
        var tile = Main.tile[sample.X, sample.Y];
        if (!tile.HasTile || tile.TileType != sample.TileType)
        {
            return;
        }

        // Some plants have only a 1 in 100 chance to drop a seed.
        var attempts = sample.TileType is TileID.AshPlants or TileID.JunglePlants or TileID.JunglePlants2
            or TileID.MushroomPlants ? 256 : RandomProbeAttempts;
        for (var attempt = 0; attempt < attempts; attempt++)
        {
            var seed = ProbeSeed(sample.TileType, tile.TileFrameX, tile.TileFrameY, attempt);
            Main.rand = new UnifiedRandom(seed);
            WorldGen._genRand = new UnifiedRandom(seed ^ 0x44524F50);
            if (sample.TileType < TileID.Count)
            {
                ProbeVanillaTile(
                    sample,
                    tile,
                    includedItems,
                    getItemReference,
                    getTileReference,
                    result,
                    logDebug);
            }
            else if (TileLoader.GetTile(sample.TileType) is { } modTile)
            {
                ProbeModTile(
                    sample,
                    modTile,
                    includedItems,
                    getItemReference,
                    getTileReference,
                    result,
                    logDebug);
            }
        }
    }

    private static void ProbeVanillaTile(
        TileProbeSample sample,
        Tile tile,
        HashSet<int> includedItems,
        Func<int, string> getItemReference,
        Func<int, string> getTileReference,
        IDictionary<(int TileType, int ItemType, string SourceName), SnapshotDrop> result,
        Action<string, Exception> logDebug)
    {
        if (VanillaTileDropMethod is null)
        {
            return;
        }

        object?[] arguments = [sample.X, sample.Y, tile, 0, 1, 0, 1, true];
        try
        {
            VanillaTileDropMethod.Invoke(null, arguments);
            AddResult((int)arguments[3]!, (int)arguments[4]!);
            AddResult((int)arguments[5]!, (int)arguments[6]!);
        }
        catch (Exception exception)
        {
            logDebug($"Could not inspect vanilla tile drop {sample.TileType}.", exception);
        }

        return;

        void AddResult(int itemType, int stack)
        {
            if (itemType <= ItemID.None || !includedItems.Contains(itemType))
            {
                return;
            }

            AddDrop(sample.TileType, itemType, stack, getItemReference, getTileReference, result);
        }
    }

    private static void ProbeModTile(
        TileProbeSample sample,
        ModTile modTile,
        HashSet<int> includedItems,
        Func<int, string> getItemReference,
        Func<int, string> getTileReference,
        IDictionary<(int TileType, int ItemType, string SourceName), SnapshotDrop> result,
        Action<string, Exception> logDebug)
    {
        try
        {
            foreach (var item in modTile.GetItemDrops(sample.X, sample.Y) ?? [])
            {
                if (item is null || item.IsAir || !includedItems.Contains(item.type))
                {
                    continue;
                }

                AddDrop(
                    sample.TileType,
                    item.type,
                    item.stack,
                    getItemReference,
                    getTileReference,
                    result);
            }
        }
        catch (Exception exception)
        {
            logDebug($"Could not inspect mod tile drop {modTile.FullName}.", exception);
        }
    }

    private static void ProbeRegisteredTiles(
        HashSet<int> includedItems,
        Func<int, string> getItemReference,
        Func<int, string> getTileReference,
        IDictionary<(int TileType, int ItemType, string SourceName), SnapshotDrop> result,
        Action<string, Exception> logDebug)
    {
        var styles = ContentSamples.ItemsByType.Values
            .Where(item => item.createTile >= TileID.Dirt && item.placeStyle >= 0 && includedItems.Contains(item.type))
            .ToLookup(static item => item.createTile, static item => item.placeStyle);
        var x = Math.Clamp(Main.spawnTileX, 10, Main.maxTilesX - 12);
        var y = Math.Clamp(Main.spawnTileY, 10, Main.maxTilesY - 12);
        var originals = CaptureTiles(x - 3, y - 3, width: 8, height: 8);
        try
        {
            for (var type = 0; type < TileLoader.TileCount; type++)
            {
                var registered = styles[type].Append(0).Distinct().Order().ToArray();
                if (type >= TileID.Count)
                {
                    if (TileLoader.GetTile(type) is not { } modTile)
                    {
                        continue;
                    }

                    foreach (var style in Enumerable.Range(0, 32).Union(registered))
                    {
                        var itemType = TileLoader.GetItemDropFromTypeAndStyle(type, style);
                        if (itemType > ItemID.None && includedItems.Contains(itemType))
                        {
                            AddDrop(type, itemType, 1, getItemReference, getTileReference, result);
                        }
                    }

                    if (modTile.GetType().GetMethod(nameof(ModTile.GetItemDrops))?.DeclaringType == typeof(ModTile))
                    {
                        continue;
                    }
                }

                var frames = GetRegisteredFrames(type, registered);
                var ground = Main.tile[x, y + 1];
                JournalTileSnapshot.Clear(ground);
                if (type < TileID.Count)
                {
                    frames = frames.Concat(GetVanillaFrames(type));
                    if (TileID.Sets.IsATreeTrunk[type] || type == TileID.PalmTree)
                    {
                        // Stop the tree's ground search inside the saved probe area.
                        ground.HasTile = true;
                        ground.TileType = type switch
                        {
                            TileID.TreeAsh => TileID.AshGrass,
                            TileID.PalmTree => TileID.Sand,
                            _ when TileID.Sets.CountsAsGemTree[type] => TileID.Stone,
                            _ => TileID.Grass
                        };
                    }
                }
                else
                {
                    // Retain the existing probes for custom tiles with no declared style metadata.
                    frames = frames.Concat(from fx in Enumerable.Range(0, 5)
                                           from fy in Enumerable.Range(0, 5)
                                           select ((short)(fx * 18), (short)(fy * 18)));
                }

                foreach (var (frameX, frameY) in frames.Distinct())
                {
                    var tile = Main.tile[x, y];
                    JournalTileSnapshot.Clear(tile);
                    tile.HasTile = true;
                    tile.TileType = (ushort)type;
                    tile.TileFrameX = frameX;
                    tile.TileFrameY = frameY;
                    ProbeSample(new TileProbeSample(x, y, type), includedItems,
                        getItemReference, getTileReference, result, logDebug);
                }
            }
        }
        finally
        {
            RestoreTiles(originals);
        }
    }

    private static void ProbeSpecialVanillaTiles(
        HashSet<int> includedItems,
        Func<int, string> getItemReference,
        Func<int, string> getTileReference,
        IDictionary<(int TileType, int ItemType, string SourceName), SnapshotDrop> result,
        Action<string, Exception> logDebug)
    {
        var x = Math.Clamp(Main.spawnTileX, 10, Main.maxTilesX - 12);
        var y = Math.Clamp(Main.spawnTileY, 10, Main.maxTilesY - 12);
        var originalTiles = CaptureTiles(x - 3, y - 3, width: 8, height: 8);

        try
        {
            JournalWorldStateIsolation.ApplyNeutralBaseline();
            WorldGen.noTileActions = false;
            using var capture = JournalTileDropCapture.Begin();

            ProbeOrbMechanic(
                x,
                y,
                TileID.Heart,
                frameOffsetX: 0,
                Lang.GetItemNameValue(ItemID.LifeCrystal),
                includedItems,
                getItemReference,
                getTileReference,
                result);
            ProbeOrbMechanic(
                x,
                y,
                TileID.ShadowOrbs,
                frameOffsetX: 0,
                Lang.GetItemNameValue(ItemID.ShadowOrb),
                includedItems,
                getItemReference,
                getTileReference,
                result);
            ProbeOrbMechanic(
                x,
                y,
                TileID.ShadowOrbs,
                frameOffsetX: 36,
                Lang.GetItemNameValue(ItemID.CrimsonHeart),
                includedItems,
                getItemReference,
                getTileReference,
                result);
            ProbePots(
                x,
                includedItems,
                getItemReference,
                getTileReference,
                result);
        }
        catch (Exception exception)
        {
            logDebug("Could not inspect special vanilla tile drops.", exception);
        }
        finally
        {
            RestoreTiles(originalTiles);
        }
    }

    private static void ProbeOrbMechanic(
        int x,
        int y,
        int tileType,
        short frameOffsetX,
        string sourceName,
        HashSet<int> includedItems,
        Func<int, string> getItemReference,
        Func<int, string> getTileReference,
        IDictionary<(int TileType, int ItemType, string SourceName), SnapshotDrop> result)
    {
        Main.rand = new UnifiedRandom(ProbeSeed(tileType, frameOffsetX));
        WorldGen._genRand = new UnifiedRandom(ProbeSeed(frameOffsetX, tileType, 1));

        for (var attempt = 0; attempt < SpecialVanillaProbeAttempts; attempt++)
        {
            PrepareOrbTiles(x, y, tileType, frameOffsetX);
            WorldGen.destroyObject = false;
            WorldGen.shadowOrbSmashed = true;
            WorldGen.shadowOrbCount = 2;
            WorldGen.CheckOrb(x, y, tileType);
            AppendCapturedDrops(
                tileType,
                sourceName,
                includedItems,
                getItemReference,
                getTileReference,
                result);

            if (tileType == TileID.Heart)
            {
                break;
            }
        }
    }

    private static void PrepareOrbTiles(int x, int y, int tileType, short frameOffsetX)
    {
        for (var offsetX = 0; offsetX < 2; offsetX++)
        {
            for (var offsetY = 0; offsetY < 2; offsetY++)
            {
                var tile = Main.tile[x + offsetX, y + offsetY];
                JournalTileSnapshot.Clear(tile);
                tile.HasTile = true;
                tile.TileType = (ushort)tileType;
                tile.TileFrameX = (short)(frameOffsetX + offsetX * 18);
                tile.TileFrameY = (short)(offsetY * 18);
            }
        }

        JournalTileSnapshot.Clear(Main.tile[x + 1, y + 1]);
        JournalTileSnapshot.Clear(Main.tile[x, y + 2]);
        JournalTileSnapshot.Clear(Main.tile[x + 1, y + 2]);
    }

    private static void ProbePots(
        int x,
        HashSet<int> includedItems,
        Func<int, string> getItemReference,
        Func<int, string> getTileReference,
        IDictionary<(int TileType, int ItemType, string SourceName), SnapshotDrop> result)
    {
        if (SpawnThingsFromPot is null)
        {
            throw new MissingMethodException(typeof(WorldGen).FullName, "SpawnThingsFromPot");
        }

        var sourceName = ResolveTileName(TileID.Pots);
        int[] depths =
        [
            Math.Clamp((int)Main.worldSurface - 50, 10, Main.maxTilesY - 10),
            Math.Clamp((int)((Main.worldSurface + Main.rockLayer) / 2d), 10, Main.maxTilesY - 10),
            Math.Clamp((int)((Main.rockLayer + Main.UnderworldLayer) / 2d), 10, Main.maxTilesY - 10),
            Math.Clamp(Main.UnderworldLayer + 20, 10, Main.maxTilesY - 10)
        ];
        Main.rand = new UnifiedRandom(0x504F5453);
        WorldGen._genRand = new UnifiedRandom(0x44524F50);

        foreach (var depth in depths)
        {
            Main.LocalPlayer.Center = new Microsoft.Xna.Framework.Vector2(x * 16, depth * 16);
            var tile = Main.tile[x, depth];
            var original = JournalTileSnapshot.Capture(tile);
            try
            {
                JournalTileSnapshot.Clear(tile);
                foreach (var hardmode in new[] { false, true })
                {
                    Main.hardMode = hardmode;
                    for (var style = 0; style < VanillaPotStyleCount; style++)
                    {
                        for (var attempt = 0; attempt < PotProbeAttempts; attempt++)
                        {
                            // Cycle the environments within the same number of rolls.
                            JournalWorldStateIsolation.SetOreTiers((attempt & 1) != 0);
                            tile.LiquidAmount = (attempt & 2) != 0 ? byte.MaxValue : (byte)0;
                            tile.WallType = (attempt & 4) != 0 ? WallID.BlueDungeonUnsafe : (ushort)0;
                            SpawnThingsFromPot(x, depth, x, depth, style);
                            AppendCapturedDrops(TileID.Pots, sourceName, includedItems,
                                getItemReference, getTileReference, result);
                        }
                    }
                }
            }
            finally
            {
                original.Restore(tile);
            }
        }

        JournalWorldStateIsolation.ApplyNeutralBaseline();
    }

    private static void AppendCapturedDrops(
        int tileType,
        string sourceName,
        HashSet<int> includedItems,
        Func<int, string> getItemReference,
        Func<int, string> getTileReference,
        IDictionary<(int TileType, int ItemType, string SourceName), SnapshotDrop> result)
    {
        try
        {
            foreach (var item in JournalTileDropCapture.Items)
            {
                if (!includedItems.Contains(item.ItemType))
                {
                    continue;
                }

                AddDrop(
                    tileType,
                    item.ItemType,
                    item.Stack,
                    getItemReference,
                    getTileReference,
                    result,
                    sourceName);
            }
        }
        finally
        {
            JournalTileDropCapture.Clear();
        }
    }

    private static Dictionary<(int X, int Y), JournalTileSnapshot> CaptureTiles(int startX, int startY, int width, int height)
    {
        Dictionary<(int X, int Y), JournalTileSnapshot> result = [];
        for (var x = startX; x < startX + width; x++)
        {
            for (var y = startY; y < startY + height; y++)
            {
                result[(x, y)] = JournalTileSnapshot.Capture(Main.tile[x, y]);
            }
        }

        foreach (var (x, y) in result.Keys)
        {
            JournalTileSnapshot.Clear(Main.tile[x, y]);
        }

        return result;
    }

    private static void RestoreTiles(Dictionary<(int X, int Y), JournalTileSnapshot> tiles)
    {
        foreach (var ((x, y), tile) in tiles)
        {
            tile.Restore(Main.tile[x, y]);
        }
    }

    private static SpawnThingsFromPotDelegate? CreatePotDropDelegate()
    {
        var method = typeof(WorldGen).GetMethod(
            "SpawnThingsFromPot",
            BindingFlags.Static | BindingFlags.NonPublic);
        return method is null
            ? null
            : (SpawnThingsFromPotDelegate)Delegate.CreateDelegate(
                typeof(SpawnThingsFromPotDelegate),
                method);
    }

    private static void AddDrop(
        int tileType,
        int itemType,
        int stack,
        Func<int, string> getItemReference,
        Func<int, string> getTileReference,
        IDictionary<(int TileType, int ItemType, string SourceName), SnapshotDrop> result,
        string? sourceName = null)
    {
        var key = (tileType, itemType, sourceName ?? string.Empty);
        var stackSize = Math.Max(1, stack);
        if (result.TryGetValue(key, out var existing))
        {
            result[key] = existing with
            {
                StackMin = Math.Min(existing.StackMin, stackSize),
                StackMax = Math.Max(existing.StackMax, stackSize)
            };
            return;
        }

        result[key] = new SnapshotDrop(
            "tile",
            getTileReference(tileType),
            getItemReference(itemType),
            1f,
            stackSize,
            stackSize,
            [],
            sourceName ?? ResolveTileName(tileType),
            HideDropRate: true);
    }

    private static string ResolveTileName(int tileType)
    {
        var placedItemType = ContentSamples.ItemsByType.Values
            .Where(item => item.createTile == tileType)
            .Select(static item => item.type)
            .FirstOrDefault(static type => type > ItemID.None);
        if (placedItemType > ItemID.None)
        {
            return Lang.GetItemNameValue(placedItemType);
        }

        var internalName = TileLoader.GetTile(tileType)?.Name ?? TileID.Search.GetName(tileType);
        return string.IsNullOrWhiteSpace(internalName)
            ? $"Tile {tileType}"
            : InternalNameWordBoundaryRegex.Replace(internalName, " ");
    }

    private readonly record struct TileProbeSample(int X, int Y, int TileType);

    private delegate void SpawnThingsFromPotDelegate(int i, int j, int x2, int y2, int style);
}
