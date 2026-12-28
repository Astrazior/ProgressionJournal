using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Terraria.ModLoader;
using static ProgressionJournal.UI.Visuals.Styles.JournalUiMetrics.Tooltip;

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
        if (bounds is not { Width: > 0, Height: > 0 })
        {
            return;
        }

        if (drawShadow)
        {
            var shadowBounds = bounds;
            shadowBounds.Offset(5, 6);
            DrawNineSlice(spriteBatch, shadowBounds, JournalUiTheme.TooltipShadow);
        }

        DrawNineSlice(
            spriteBatch,
            bounds,
            JournalUiTheme.GetTooltipTint(accent, accentStrength));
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
            JournalUiTheme.PanelFrameTint);
    }

    private static Texture2D GetFrameTexture()
    {
        return ModContent.Request<Texture2D>(JournalUiTextures.TooltipFrame).Value;
    }

    private static void DrawNineSlice(
        SpriteBatch spriteBatch,
        Rectangle bounds,
        Color color)
    {
        var texture = GetFrameTexture();
        var destinationCornerWidth = Math.Min(DestinationCornerSize, bounds.Width / 2);
        var destinationCornerHeight = Math.Min(DestinationCornerSize, bounds.Height / 2);
        var destinationCenterWidth = bounds.Width - destinationCornerWidth * 2;
        var destinationCenterHeight = bounds.Height - destinationCornerHeight * 2;
        const int sourceCenterSize = TextureSize - SourceCornerSize * 2;

        DrawSlice(
            spriteBatch,
            texture,
            new Rectangle(0, 0, SourceCornerSize, SourceCornerSize),
            new Rectangle(bounds.X, bounds.Y, destinationCornerWidth, destinationCornerHeight),
            color);
        DrawSlice(
            spriteBatch,
            texture,
            new Rectangle(SourceCornerSize, 0, sourceCenterSize, SourceCornerSize),
            new Rectangle(
                bounds.X + destinationCornerWidth,
                bounds.Y,
                destinationCenterWidth,
                destinationCornerHeight),
            color);
        DrawSlice(
            spriteBatch,
            texture,
            new Rectangle(TextureSize - SourceCornerSize, 0, SourceCornerSize, SourceCornerSize),
            new Rectangle(
                bounds.Right - destinationCornerWidth,
                bounds.Y,
                destinationCornerWidth,
                destinationCornerHeight),
            color);
        DrawSlice(
            spriteBatch,
            texture,
            new Rectangle(0, SourceCornerSize, SourceCornerSize, sourceCenterSize),
            new Rectangle(
                bounds.X,
                bounds.Y + destinationCornerHeight,
                destinationCornerWidth,
                destinationCenterHeight),
            color);
        DrawSlice(
            spriteBatch,
            texture,
            new Rectangle(SourceCornerSize, SourceCornerSize, sourceCenterSize, sourceCenterSize),
            new Rectangle(
                bounds.X + destinationCornerWidth,
                bounds.Y + destinationCornerHeight,
                destinationCenterWidth,
                destinationCenterHeight),
            color);
        DrawSlice(
            spriteBatch,
            texture,
            new Rectangle(
                TextureSize - SourceCornerSize,
                SourceCornerSize,
                SourceCornerSize,
                sourceCenterSize),
            new Rectangle(
                bounds.Right - destinationCornerWidth,
                bounds.Y + destinationCornerHeight,
                destinationCornerWidth,
                destinationCenterHeight),
            color);
        DrawSlice(
            spriteBatch,
            texture,
            new Rectangle(0, TextureSize - SourceCornerSize, SourceCornerSize, SourceCornerSize),
            new Rectangle(
                bounds.X,
                bounds.Bottom - destinationCornerHeight,
                destinationCornerWidth,
                destinationCornerHeight),
            color);
        DrawSlice(
            spriteBatch,
            texture,
            new Rectangle(
                SourceCornerSize,
                TextureSize - SourceCornerSize,
                sourceCenterSize,
                SourceCornerSize),
            new Rectangle(
                bounds.X + destinationCornerWidth,
                bounds.Bottom - destinationCornerHeight,
                destinationCenterWidth,
                destinationCornerHeight),
            color);
        DrawSlice(
            spriteBatch,
            texture,
            new Rectangle(
                TextureSize - SourceCornerSize,
                TextureSize - SourceCornerSize,
                SourceCornerSize,
                SourceCornerSize),
            new Rectangle(
                bounds.Right - destinationCornerWidth,
                bounds.Bottom - destinationCornerHeight,
                destinationCornerWidth,
                destinationCornerHeight),
            color);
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
