using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Terraria.ModLoader;
using static ProgressionJournal.UI.Visuals.Styles.JournalUiMetrics.SourceCard;

namespace ProgressionJournal.UI.Visuals.Renderers;

internal static class JournalSourceCardRenderer
{
    public static void Draw(
        SpriteBatch spriteBatch,
        Rectangle bounds,
        Color accent,
        bool highlighted = false)
    {
        var colors = JournalUiTheme.GetSourceCardStyle(accent, highlighted);
        var inner = bounds;
        inner.Inflate(-BackgroundInset, -BackgroundInset);
        if (inner is { Width: > 0, Height: > 0 })
        {
            var backgroundTexture = ModContent.Request<Texture2D>(
                JournalUiTextures.VolumetricPanelBackground).Value;
            spriteBatch.Draw(backgroundTexture, inner, colors.Background);
        }

        var frameTexture = ModContent.Request<Texture2D>(
            JournalUiTextures.SourceCardFrame).Value;
        JournalNineSliceRenderer.Draw(
            spriteBatch,
            frameTexture,
            bounds,
            SourceCornerSize,
            DestinationCornerSize,
            colors.Border);
    }
}
