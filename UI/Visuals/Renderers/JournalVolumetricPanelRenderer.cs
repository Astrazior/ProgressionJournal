using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Terraria;
using Terraria.ModLoader;
using static ProgressionJournal.UI.Visuals.Styles.JournalUiMetrics.VolumetricPanel;

namespace ProgressionJournal.UI.Visuals.Renderers;

internal static class JournalVolumetricPanelRenderer
{
    public static void Draw(
        SpriteBatch spriteBatch,
        Rectangle bounds,
        Color background,
        Color border,
        bool drawShadow = true,
        bool preservePalette = false,
        string? frameTextureOverridePath = null,
        string? backgroundTextureOverridePath = null,
        string gradientTexturePath = JournalUiTextures.VolumetricPanelBackground)
    {
        if (bounds is not { Width: > 0, Height: > 0 })
        {
            return;
        }

        var frameTexture = ModContent.Request<Texture2D>(
            frameTextureOverridePath ?? JournalUiTextures.VolumetricPanelFrame).Value;
        var backgroundTexture = backgroundTextureOverridePath is null
            ? ModContent.Request<Texture2D>(gradientTexturePath).Value
            : Main.Assets.Request<Texture2D>(backgroundTextureOverridePath).Value;
        var colors = JournalUiTheme.GetPanelTints(background, border, preservePalette);

        if (drawShadow)
        {
            var shadowBounds = bounds;
            shadowBounds.Offset(ShadowOffsetX, ShadowOffsetY);
            JournalNineSliceRenderer.Draw(
                spriteBatch,
                frameTexture,
                shadowBounds,
                SourceCornerSize,
                DestinationCornerSize,
                JournalUiTheme.PanelShadow);
        }

        var inner = bounds;
        inner.Inflate(-FrameInset, -FrameInset);
        if (inner is { Width: > 0, Height: > 0 })
        {
            if (backgroundTextureOverridePath is null)
            {
                spriteBatch.Draw(
                    backgroundTexture,
                    inner,
                    colors.Background);
            }
            else
            {
                DrawCroppedBackground(spriteBatch, backgroundTexture, inner);
            }
        }

        JournalNineSliceRenderer.Draw(
            spriteBatch,
            frameTexture,
            bounds,
            SourceCornerSize,
            DestinationCornerSize,
            colors.Border);
    }

    private static void DrawCroppedBackground(SpriteBatch spriteBatch, Texture2D texture, Rectangle destination)
    {
        var source = new Rectangle(0, 0, texture.Width, texture.Height);
        var sourceAspectRatio = (float)source.Width / source.Height;
        var destinationAspectRatio = (float)destination.Width / destination.Height;

        if (sourceAspectRatio > destinationAspectRatio)
        {
            source.Width = Math.Max(1, (int)MathF.Round(source.Height * destinationAspectRatio));
            source.X = (texture.Width - source.Width) / 2;
        }
        else if (sourceAspectRatio < destinationAspectRatio)
        {
            source.Height = Math.Max(1, (int)MathF.Round(source.Width / destinationAspectRatio));
            source.Y = (texture.Height - source.Height) / 2;
        }

        spriteBatch.Draw(texture, destination, source, Color.White);
    }
}
