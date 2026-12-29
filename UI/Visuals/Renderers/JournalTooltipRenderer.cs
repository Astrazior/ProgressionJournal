using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Terraria.ModLoader;

namespace ProgressionJournal.UI.Visuals.Renderers;

internal static class JournalTooltipRenderer
{
    public static void DrawPanel(
        SpriteBatch spriteBatch,
        Rectangle bounds,
        Color accent,
        bool drawShadow = true,
        float accentStrength = JournalUiTheme.TooltipAccentStrength)
    {
        JournalVolumetricPanelRenderer.Draw(
            spriteBatch,
            bounds,
            JournalUiTheme.PanelBackground,
            JournalUiTheme.GetTooltipTint(accent, accentStrength),
            drawShadow,
            preservePalette: true,
            gradientTexturePath: JournalUiTextures.InsetBackground);
    }

    public static void DrawRule(
        SpriteBatch spriteBatch,
        Rectangle bounds)
    {
        if (bounds is not { Width: > 0, Height: > 0 })
        {
            return;
        }

        var texture = ModContent.Request<Texture2D>(JournalUiTextures.SourceHeaderDivider).Value;
        var destination = new Rectangle(
            bounds.X,
            bounds.Center.Y - texture.Height / 2,
            bounds.Width,
            texture.Height);
        var leftWidth = Math.Min(JournalUiMetrics.DividerLeftCapWidth, destination.Width);
        var remainingWidth = Math.Max(0, destination.Width - leftWidth);
        var rightWidth = Math.Min(JournalUiMetrics.DividerRightCapWidth, remainingWidth);
        var middleWidth = remainingWidth - rightWidth;
        var sourceMiddleWidth =
            texture.Width - JournalUiMetrics.DividerLeftCapWidth - JournalUiMetrics.DividerRightCapWidth;

        DrawSlice(
            spriteBatch,
            texture,
            new Rectangle(0, 0, JournalUiMetrics.DividerLeftCapWidth, texture.Height),
            new Rectangle(
                destination.X,
                destination.Y,
                leftWidth,
                destination.Height),
            JournalUiTheme.PanelFrameTint);
        DrawSlice(
            spriteBatch,
            texture,
            new Rectangle(
                JournalUiMetrics.DividerLeftCapWidth,
                0,
                sourceMiddleWidth,
                texture.Height),
            new Rectangle(
                destination.X + leftWidth,
                destination.Y,
                middleWidth,
                destination.Height),
            JournalUiTheme.PanelFrameTint);
        DrawSlice(
            spriteBatch,
            texture,
            new Rectangle(
                texture.Width - JournalUiMetrics.DividerRightCapWidth,
                0,
                JournalUiMetrics.DividerRightCapWidth,
                texture.Height),
            new Rectangle(
                destination.Right - rightWidth,
                destination.Y,
                rightWidth,
                destination.Height),
            JournalUiTheme.PanelFrameTint);
    }

    public static void DrawMarker(
        SpriteBatch spriteBatch,
        Rectangle bounds)
    {
        if (bounds is not { Width: > 0, Height: > 0 })
        {
            return;
        }

        spriteBatch.Draw(
            ModContent.Request<Texture2D>(JournalUiTextures.TooltipMarker).Value,
            bounds,
            JournalUiTheme.SteelFrameTint);
    }

    private static void DrawSlice(
        SpriteBatch spriteBatch,
        Texture2D texture,
        Rectangle source,
        Rectangle destination,
        Color color)
    {
        if (destination is { Width: > 0, Height: > 0 })
        {
            spriteBatch.Draw(texture, destination, source, color);
        }
    }
}
