using Microsoft.Xna.Framework.Graphics;
using ReLogic.Content;
using Terraria;
using Terraria.ModLoader;

namespace ProgressionJournal.Systems;

public sealed class JournalProfileSystem : ModSystem
{
    public override void PostSetupContent()
    {
        if (Main.dedServ)
        {
            return;
        }

        RegisterRedemptionQuests();
        JournalProfileRegistry.Load(JournalRepository.GetAllVanillaEntries());
        JournalBuildStorage.Reload();
        foreach (var path in Mod.GetFileNames().Where(static path =>
                     path.StartsWith("Assets/UI/", StringComparison.OrdinalIgnoreCase)
                     && (path.EndsWith(".rawimg", StringComparison.OrdinalIgnoreCase)
                         || path.EndsWith(".png", StringComparison.OrdinalIgnoreCase))))
        {
            Mod.Assets.Request<Texture2D>(Path.ChangeExtension(path, null), AssetRequestMode.AsyncLoad);
        }

        var profiles = JournalProfileRegistry.All;
        Main.QueueMainThreadAction(JournalSourceToken.PrepareBestiaryIcons);
        JournalProfileIconResolver.Prepare(profiles);
        JournalStageIconCatalog.Prepare(profiles);
        JournalLegacyDirectDropAnalyzer.PrepareRuntimeCatalog();
        JournalArmorSetOverviewResolver.Prepare();
    }

    public override void PostSetupRecipes()
    {
        if (!Main.dedServ)
        {
            JournalItemSourceResolver.Prepare();
            JournalRepository.PrepareComparisonWeapons();
            JournalUiState.PrepareComparisonIcons();
        }
    }

    private static void RegisterRedemptionQuests()
    {
        if (!ModLoader.TryGetMod("Redemption", out var mod))
        {
            return;
        }

        // Redemption 0.8.0.5080 uses quest counters in its Boss Checklist callbacks.
        var quests = mod.Code.GetType("Redemption.Globals.RedeQuest");
        RegisterCounter(mod.Code.GetType("Redemption.Globals.RedeBossDowned"), "erhanDeath", 1);
        RegisterCounter(quests, "calaviaVar", 3);
        RegisterCounter(quests, "spiritZealotVar", 3);
        RegisterCounter(quests, "demonSpiritVar", 3);
        RegisterCounter(quests, "eymenVar", 9);
        RegisterCounter(quests, "nozaVar", 5);

        static void RegisterCounter(Type? owner, string name, int minimum)
        {
            const System.Reflection.BindingFlags flags = System.Reflection.BindingFlags.Static
                | System.Reflection.BindingFlags.Public | System.Reflection.BindingFlags.NonPublic;
            if (owner?.GetField(name, flags) is not { } field
                || (field.FieldType != typeof(byte) && field.FieldType != typeof(int)))
            {
                return;
            }

            JournalProfileUnlockRegistry.Register($"Redemption/{name}",
                () => Convert.ToInt32(field.GetValue(null)) >= minimum);
        }
    }

    public override void Unload()
    {
        JournalItemSourceResolver.Clear();
        JournalRepository.ClearComparisonWeapons();
        JournalUiState.ClearComparisonIcons();
        JournalProfileIconResolver.Clear();
        JournalStageIconCatalog.Clear();
        JournalBuildStorage.Clear();
        JournalProfileRegistry.Unload();
    }
}
