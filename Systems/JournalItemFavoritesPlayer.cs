using Terraria.ID;
using Terraria.ModLoader;
using Terraria.ModLoader.IO;

namespace ProgressionJournal.Systems;

public sealed class JournalItemFavoritesPlayer : ModPlayer
{
    private const string SaveKey = "Items";
    private List<string> _persistentIds = [];

    internal IReadOnlyList<int> ItemIds { get; private set; } = [];

    public override void SaveData(TagCompound tag)
    {
        if (_persistentIds.Count > 0)
        {
            tag[SaveKey] = _persistentIds.ToList();
        }
    }

    public override void LoadData(TagCompound tag)
    {
        _persistentIds = tag.GetList<string>(SaveKey).Distinct(StringComparer.Ordinal).ToList();
        ResolveItems();
    }

    internal void Toggle(int itemId)
    {
        if (itemId <= ItemID.None || !ContentSamples.ItemPersistentIdsByNetIds.TryGetValue(itemId, out var key))
        {
            return;
        }

        if (!_persistentIds.Remove(key))
        {
            _persistentIds.Insert(0, key);
        }

        ResolveItems();
    }

    private void ResolveItems()
    {
        // Keep missing mods' keys in the character save until their items are available again.
        ItemIds = _persistentIds
            .Select(static key => ContentSamples.ItemNetIdsByPersistentIds.GetValueOrDefault(key))
            .Where(static id => id > ItemID.None)
            .ToArray();
    }
}
