using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using ReLogic.Content;
using Terraria;
using Terraria.GameContent;
using Terraria.ID;
using Terraria.ModLoader;

namespace ProgressionJournal.UI.Utilities;

public static class JournalProfileIconResolver
{
    private static readonly Dictionary<string, JournalProfileIcon> Icons = new(StringComparer.OrdinalIgnoreCase);

    internal static void Prepare(IReadOnlyList<JournalProfile> profiles)
    {
        Clear();
        foreach (var profile in profiles)
        {
            Icons[profile.Id] = string.Equals(profile.Id, JournalProfileIds.Vanilla, StringComparison.OrdinalIgnoreCase)
                ? ResolveVanillaIcon()
                : ResolveModIcon(profile);
        }
    }

    internal static void Clear() => Icons.Clear();

    public static JournalProfileIcon GetIcon(JournalProfile profile) =>
        Icons.TryGetValue(profile.Id, out var icon)
            ? icon
            : new JournalProfileIcon(TextureAssets.Item[ItemID.Book]);

    private static JournalProfileIcon ResolveVanillaIcon()
    {
        var path = ModContent.HasAsset("Terraria/" + JournalUiTextures.VanillaProfileIcon)
            ? JournalUiTextures.VanillaProfileIcon
            : JournalUiTextures.WorkshopWorlds;
        return new JournalProfileIcon(Main.Assets.Request<Texture2D>(path, AssetRequestMode.AsyncLoad));
    }

    private static JournalProfileIcon ResolveModIcon(JournalProfile profile)
    {
        foreach (var requirement in profile.Document.RequiredMods)
        {
            if (!ModLoader.TryGetMod(requirement.Name, out var mod))
            {
                continue;
            }

            if (mod.RequestAssetIfExists<Texture2D>("icon", out var iconAsset)
                || mod.RequestAssetIfExists("Icon", out iconAsset))
            {
                return new JournalProfileIcon(iconAsset);
            }
        }

        return new JournalProfileIcon(TextureAssets.Item[ItemID.Book]);
    }
}

public readonly record struct JournalProfileIcon(
    Asset<Texture2D> Texture,
    Rectangle? SourceRectangle = null);
