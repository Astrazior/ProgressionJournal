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
    private const string AchievementsTexturePath = "Images/UI/Achievements";
    private const string VanillaAchievementId = "PURIFY_ENTIRE_WORLD";
    private const int AchievementIconSize = 64;

    private static readonly Dictionary<string, JournalProfileIcon> Icons = new(StringComparer.OrdinalIgnoreCase);
    private static Asset<Texture2D>? _achievements;

    internal static void Prepare(IReadOnlyList<JournalProfile> profiles)
    {
        Clear();
        _achievements = Main.Assets.Request<Texture2D>(AchievementsTexturePath, AssetRequestMode.AsyncLoad);
        foreach (var profile in profiles)
        {
            if (profile.Id != JournalProfileIds.Vanilla)
            {
                Icons[profile.Id] = ResolveModIcon(profile);
            }
        }
    }

    internal static void Clear()
    {
        Icons.Clear();
        _achievements = null;
    }

    public static JournalProfileIcon GetIcon(JournalProfile profile)
    {
        if (_achievements is { } texture
            && string.Equals(profile.Id, JournalProfileIds.Vanilla, StringComparison.OrdinalIgnoreCase))
        {
            var iconIndex = Main.Achievements.GetIconIndex(VanillaAchievementId);
            if (iconIndex >= 0)
            {
                var columns = texture.Value.Width / AchievementIconSize;
                if (columns > 0)
                {
                    return new JournalProfileIcon(
                        texture,
                        new Rectangle(
                            iconIndex % columns * AchievementIconSize,
                            iconIndex / columns * AchievementIconSize,
                            AchievementIconSize,
                            AchievementIconSize));
                }
            }
        }

        return Icons.TryGetValue(profile.Id, out var icon)
            ? icon
            : new JournalProfileIcon(TextureAssets.Item[ItemID.Book]);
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
