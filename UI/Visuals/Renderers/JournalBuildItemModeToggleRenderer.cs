using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Terraria;
using Terraria.GameContent;
using Terraria.ID;
using Terraria.ModLoader;
using static ProgressionJournal.UI.Visuals.Styles.JournalUiMetrics.BuildItemModeToggle;

namespace ProgressionJournal.UI.Visuals.Renderers;

internal static class JournalBuildItemModeToggleRenderer
{
    public static void Draw(
        SpriteBatch spriteBatch,
        Rectangle bounds,
        bool allItemsEnabled,
        bool hovered)
    {
        var panel = JournalUiTheme.GetBuildModePanelStyle(hovered);
        var outer = bounds;
        outer.Inflate(-OuterInset, -OuterInset);
        JournalVolumetricPanelRenderer.Draw(spriteBatch, outer, panel.Background, panel.Border);

        var content = outer;
        content.Inflate(-ContentInset, -ContentInset);
        var iconWidth = Math.Max(1, (content.Width - IconGap) / 2);
        var leftIconBounds = new Rectangle(content.X, content.Y, iconWidth, content.Height);
        var rightIconBounds = new Rectangle(
            content.Right - iconWidth,
            content.Y,
            iconWidth,
            content.Height);

        var bookTexture = ModContent.Request<Texture2D>(JournalUiTextures.JournalButtonIcon).Value;

        DrawTextureIcon(
            spriteBatch,
            leftIconBounds,
            bookTexture,
            bookTexture.Frame(),
            JournalUiTheme.GetBuildModeIconColor(!allItemsEnabled, hovered),
            1f);
        DrawItemIcon(
            spriteBatch,
            rightIconBounds,
            ItemID.Chest,
            JournalUiTheme.GetBuildModeIconColor(allItemsEnabled, hovered),
            1f);
    }

    private static void DrawItemIcon(
        SpriteBatch spriteBatch,
        Rectangle bounds,
        int itemId,
        Color color,
        float padding)
    {
        Main.instance.LoadItem(itemId);
        var texture = TextureAssets.Item[itemId].Value;
        var frame = Main.itemAnimations[itemId]?.GetFrame(texture) ?? texture.Frame();
        DrawTextureIcon(spriteBatch, bounds, texture, frame, color, padding);
    }

    private static void DrawTextureIcon(
        SpriteBatch spriteBatch,
        Rectangle bounds,
        Texture2D texture,
        Rectangle frame,
        Color color,
        float padding)
    {
        var maxSize = Math.Max(1f, Math.Min(bounds.Width, bounds.Height) - padding);
        var scale = Math.Min(maxSize / frame.Width, maxSize / frame.Height);
        var position = new Vector2(bounds.Center.X, bounds.Center.Y);

        spriteBatch.Draw(
            texture,
            position,
            frame,
            color,
            0f,
            frame.Size() * 0.5f,
            scale,
            SpriteEffects.None,
            0f);
    }
}
