using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Terraria.ModLoader;
using static ProgressionJournal.UI.Visuals.Styles.JournalUiMetrics.VolumetricPanel;

namespace ProgressionJournal.UI.Visuals.Renderers;

internal static class JournalNavigationButtonRenderer
{
    public static void DrawProfileTab(SpriteBatch spriteBatch, Rectangle bounds, JournalButtonStyle style)
    {
        var inner = new Rectangle(
            bounds.X + FrameInset, bounds.Y, bounds.Width - FrameInset * 2, bounds.Height - FrameInset);
        if (inner is not { Width: > 0, Height: > 0 })
        {
            return;
        }

        var background = ModContent.Request<Texture2D>(JournalUiTextures.InsetBackground).Value;
        var frame = ModContent.Request<Texture2D>(JournalUiTextures.VolumetricPanelFrame).Value;
        spriteBatch.Draw(background, inner, style.Background);
        JournalNineSliceRenderer.Draw(
            spriteBatch, frame, bounds, SourceCornerSize, DestinationCornerSize, style.Border, openTop: true);
    }

    public static void DrawOption(SpriteBatch spriteBatch, Rectangle bounds, bool active, bool hovered)
    {
        var frame = JournalUiTextures.Build.GetOptionTexture(active, hovered);
        JournalNineSliceRenderer.Draw(spriteBatch, frame, bounds, SourceCornerSize, DestinationCornerSize, Color.White);
    }
}
