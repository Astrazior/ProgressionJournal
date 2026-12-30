using Terraria.ModLoader;

namespace ProgressionJournal.Data.Profiles;

public static class JournalProfileRegistry
{
    private static readonly Dictionary<string, JournalProfile> Profiles =
        new(StringComparer.OrdinalIgnoreCase);
    private static JournalProfile? _active;

    public static IReadOnlyList<JournalProfile> All => Profiles.Values
        .Where(IsAvailable)
        .OrderByDescending(static profile => profile.Id == JournalProfileIds.Vanilla)
        .ThenBy(static profile => profile.DisplayName, StringComparer.CurrentCultureIgnoreCase)
        .ToArray();

    public static JournalProfile Active =>
        _active ?? throw new InvalidOperationException("Journal profiles have not been loaded.");

    public static bool IsLoaded => _active is not null;

    internal static Dictionary<int, JournalLocalizedText[]> VanillaFishingConditions { get; private set; } = [];

    public static void Load(IReadOnlyList<JournalEntry> vanillaEntries)
    {
        Profiles.Clear();
        VanillaFishingConditions = JournalFishingSourceResolver.BuildVanillaConditions();
        Register(JournalProfileStorage.CreateVanillaProfile(vanillaEntries));
        LoadBundledProfiles();
        JournalProfileUnlockRegistry.PrepareModFlags(Profiles.Values.Where(IsAvailable));

        var activeId = JournalProfileStorage.LoadActiveProfileId();
        _active = TryGet(activeId, out var selected) && IsAvailable(selected)
            ? selected
            : Profiles[JournalProfileIds.Vanilla];

        JournalItemSourceResolver.ClearCache();
    }

    private static void Register(JournalProfile profile)
    {
        Profiles[profile.Id] = profile;
    }

    public static void RefreshVanillaProfile(IReadOnlyList<JournalEntry> entries)
    {
        var wasActive = _active is not null
            && string.Equals(_active.Id, JournalProfileIds.Vanilla, StringComparison.OrdinalIgnoreCase);
        var profile = JournalProfileStorage.CreateVanillaProfile(entries);
        Profiles[profile.Id] = profile;

        if (wasActive)
        {
            _active = profile;
            JournalItemSourceResolver.ClearCache();
        }

        JournalArmorSetOverviewResolver.Prepare();
    }

    public static bool TryGet(string profileId, out JournalProfile profile)
    {
        return Profiles.TryGetValue(profileId, out profile!);
    }

    public static bool Select(string profileId)
    {
        if (!TryGet(profileId, out var profile) || !IsAvailable(profile))
        {
            return false;
        }

        _active = profile;
        JournalItemSourceResolver.ClearCache();
        JournalProfileStorage.SaveActiveProfileId(profile.Id);
        return true;
    }

    public static void Unload()
    {
        Profiles.Clear();
        VanillaFishingConditions.Clear();
        _active = null;
        JournalProfileUnlockRegistry.Clear();
        JournalNpcUnlockTracker.Clear();
        JournalItemSourceResolver.ClearCache();
    }

    private static bool IsAvailable(JournalProfile profile)
    {
        return profile.Document.RequiredMods.All(requirement => ModLoader.HasMod(requirement.Name));
    }

    private static void LoadBundledProfiles()
    {
        var mod = ProgressionJournal.Instance;
        if (mod is null)
        {
            return;
        }

        foreach (var path in mod.GetFileNames()
                     .Where(static path =>
                         path.StartsWith("Profiles/Mods/", StringComparison.OrdinalIgnoreCase)
                         && path.EndsWith("/profile.json", StringComparison.OrdinalIgnoreCase)))
        {
            try
            {
                var json = System.Text.Encoding.UTF8.GetString(mod.GetFileBytes(path));
                if (JournalProfileStorage.TryParseBuiltIn(json, out var profile, out var error)
                    && profile is not null)
                {
                    Register(profile);
                    continue;
                }

                mod.Logger.Error($"Failed to load bundled profile '{path}': {error}");
            }
            catch (Exception exception)
            {
                mod.Logger.Error($"Failed to load bundled profile '{path}'.", exception);
            }
        }
    }
}
