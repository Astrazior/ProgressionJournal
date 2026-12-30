using Terraria;
using Terraria.ID;

namespace ProgressionJournal.Data.Repositories;

public static partial class JournalRepository
{
    internal static IReadOnlyList<Item> ComparisonWeapons { get; private set; } = [];

    internal static void PrepareComparisonWeapons()
    {
        ComparisonWeapons = ContentSamples.ItemsByType
            .Where(static pair => pair.Key == pair.Value.type)
            .Select(static pair => pair.Value)
            .Where(IsComparisonWeapon)
            .OrderBy(static item => item.ModItem?.Mod.DisplayNameClean ?? string.Empty, StringComparer.CurrentCultureIgnoreCase)
            .ThenBy(static item => Lang.GetItemNameValue(item.type), StringComparer.CurrentCultureIgnoreCase)
            .ToArray();
    }

    internal static void ClearComparisonWeapons() => ComparisonWeapons = [];

    internal static bool IsComparisonWeapon(Item item) =>
        item is { IsAir: false, type: > ItemID.None, useStyle: > 0, pick: 0, hammer: 0, createTile: < 0, makeNPC: <= 0 }
        && IsWeaponItem(item);
}
