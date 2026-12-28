using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Terraria.ModLoader;

namespace ProgressionJournal.UI.Visuals.Renderers;

internal static class JournalNavigationButtonRenderer
{
    public static void DrawTab(
        SpriteBatch spriteBatch,
        Rectangle bounds,
        JournalButtonStyle style,
        bool hovered)
    {
        Draw(
            spriteBatch,
            bounds,
            JournalUiTheme.GetNavigationStyle(style, hovered, profile: false),
            JournalUiTextures.StageControlFrame,
            JournalUiMetrics.TabSourceCornerSize,
            JournalUiMetrics.TabCornerSize,
            JournalUiMetrics.TabFaceInset,
            JournalUiMetrics.TabFaceInset,
            faceAfterFrame: true);
    }

    public static void DrawProfile(
        SpriteBatch spriteBatch,
        Rectangle bounds,
        JournalButtonStyle style,
        bool hovered)
    {
        Draw(
            spriteBatch,
            bounds,
            JournalUiTheme.GetNavigationStyle(style, hovered, profile: true),
            JournalUiTextures.ProfileButtonFrame,
            JournalUiMetrics.ProfileSourceCornerSize,
            JournalUiMetrics.ProfileCornerSize,
            0,
            JournalUiMetrics.ProfileFaceVerticalInset,
            faceAfterFrame: false);
    }

    private static void Draw(
        SpriteBatch spriteBatch,
        Rectangle bounds,
        JournalPanelStyle colors,
        string frameTexturePath,
        int sourceCornerSize,
        int destinationCornerSize,
        int faceHorizontalInset,
        int faceVerticalInset,
        bool faceAfterFrame)
    {
        if (bounds is not { Width: > 0, Height: > 0 })
        {
            return;
        }

        if (!faceAfterFrame)
        {
            DrawFace(
                spriteBatch,
                bounds,
                faceHorizontalInset,
                faceVerticalInset,
                colors.Background);
        }

        var frameTexture = ModContent.Request<Texture2D>(frameTexturePath).Value;
        JournalNineSliceRenderer.Draw(
            spriteBatch,
            frameTexture,
            bounds,
            sourceCornerSize,
            destinationCornerSize,
            colors.Border);

        if (faceAfterFrame)
        {
            DrawFace(
                spriteBatch,
                bounds,
                faceHorizontalInset,
                faceVerticalInset,
                colors.Background);
        }
    }

    private static void DrawFace(
        SpriteBatch spriteBatch,
        Rectangle bounds,
        int horizontalInset,
        int verticalInset,
        Color faceColor)
    {
        bounds.Inflate(-horizontalInset, -verticalInset);
        if (bounds is not { Width: > 0, Height: > 0 })
        {
            return;
        }

        var backgroundTexture = ModContent.Request<Texture2D>(JournalUiTextures.VolumetricPanelBackground).Value;
        spriteBatch.Draw(backgroundTexture, bounds, faceColor);
    }
}
