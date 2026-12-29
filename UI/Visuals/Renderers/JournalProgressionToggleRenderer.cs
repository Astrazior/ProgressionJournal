using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using ReLogic.Content;
using Terraria.ModLoader;
using static ProgressionJournal.UI.Visuals.Styles.JournalUiMetrics.ProgressionToggle;

namespace ProgressionJournal.UI.Visuals.Renderers;

internal static class JournalProgressionToggleRenderer
{
    private static readonly Asset<Texture2D> CheckTexture =
        ModContent.Request<Texture2D>(JournalUiTextures.ProgressionModeCheck);

    public static void Draw(
        SpriteBatch spriteBatch,
        Rectangle bounds,
        JournalButtonStyle style,
        bool enabled,
        bool hovered)
    {
        var colors = JournalUiTheme.GetProgressionToggleStyle(style, enabled, hovered);
        var frameTexture = ModContent.Request<Texture2D>(JournalUiTextures.StageControlFrame).Value;
        var backgroundTexture = ModContent.Request<Texture2D>(JournalUiTextures.VolumetricPanelBackground).Value;

        if (JournalUiTheme.DrawDropShadows)
        {
            var shadow = bounds;
            shadow.Offset(1, 1);
            JournalNineSliceRenderer.Draw(
                spriteBatch,
                frameTexture,
                shadow,
                SourceCornerSize,
                DestinationCornerSize,
                JournalUiTheme.ProgressionToggleShadow);
        }

        var face = bounds;
        face.Inflate(-3, -3);
        if (face is { Width: > 0, Height: > 0 })
        {
            spriteBatch.Draw(backgroundTexture, face, colors.Background);
        }

        JournalNineSliceRenderer.Draw(
            spriteBatch,
            frameTexture,
            bounds,
            SourceCornerSize,
            DestinationCornerSize,
            colors.Border);

        if (enabled)
        {
            DrawCheck(spriteBatch, bounds, hovered);
        }
    }

    private static void DrawCheck(SpriteBatch spriteBatch, Rectangle bounds, bool hovered)
    {
        var texture = CheckTexture.Value;
        var position = new Vector2(bounds.Center.X, bounds.Center.Y);
        spriteBatch.Draw(
            texture,
            position,
            null,
            JournalUiTheme.GetProgressionCheckColor(hovered),
            0f,
            new Vector2(texture.Width * 0.5f, texture.Height * 0.5f),
            1f,
            SpriteEffects.None,
            0f);
    }
}
