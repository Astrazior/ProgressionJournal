using Terraria;

namespace ProgressionJournal.Data.Resolvers;

// Tile is a handle to shared arrays. Copy the values, not the handle.
internal readonly record struct JournalTileSnapshot(
    TileTypeData Block,
    WallTypeData Wall,
    LiquidData Liquid,
    TileWallWireStateData State,
    TileWallBrightnessInvisibilityData Coatings)
{
    public static JournalTileSnapshot Capture(Tile tile) => new(
        tile.Get<TileTypeData>(),
        tile.Get<WallTypeData>(),
        tile.Get<LiquidData>(),
        tile.Get<TileWallWireStateData>(),
        tile.Get<TileWallBrightnessInvisibilityData>());

    // Leave any additional tile data registered by other mods untouched.
    public static void Clear(Tile tile) => default(JournalTileSnapshot).Restore(tile);

    public void Restore(Tile tile)
    {
        tile.Get<TileTypeData>() = Block;
        tile.Get<WallTypeData>() = Wall;
        tile.Get<LiquidData>() = Liquid;
        tile.Get<TileWallWireStateData>() = State;
        tile.Get<TileWallBrightnessInvisibilityData>() = Coatings;
    }
}
