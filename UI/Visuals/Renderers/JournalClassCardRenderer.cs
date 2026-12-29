using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Terraria.ModLoader;
using static ProgressionJournal.UI.Visuals.Styles.JournalUiMetrics.ClassCard;

namespace ProgressionJournal.UI.Visuals.Renderers;

internal static class JournalClassCardRenderer
{
    public static void Draw(
        SpriteBatch spriteBatch,
        Rectangle bounds,
        JournalClassPalette palette,
        bool selected,
        bool hovered)
    {
        if (bounds.Width <= 0 || bounds.Height <= 0)
        {
            return;
        }

        if (selected)
        {
            bounds.Offset(0, -1);
        }

        var frameTexture = ModContent.Request<Texture2D>(JournalUiTextures.VolumetricPanelFrame).Value;
        var backgroundTexture = ModContent.Request<Texture2D>(JournalUiTextures.VolumetricPanelBackground).Value;

        var colors = JournalUiTheme.GetClassCardStyle(palette, selected, hovered);
        JournalNineSliceRenderer.DrawShadow(
            spriteBatch,
            frameTexture,
            bounds,
            FrameSourceCornerSize,
            FrameDestinationCornerSize,
            colors.Shadow);

        var face = bounds;
        face.Inflate(-FrameInset, -FrameInset);
        if (face is { Width: > 0, Height: > 0 })
        {
            spriteBatch.Draw(
                backgroundTexture,
                face,
                colors.Face);
        }

        JournalNineSliceRenderer.Draw(
            spriteBatch,
            frameTexture,
            bounds,
            FrameSourceCornerSize,
            FrameDestinationCornerSize,
            colors.Frame);

        var plateWidth = (face.Width - 22) / 3;
        if (plateWidth <= 0)
        {
            return;
        }

        var plate = new Rectangle(face.X + (face.Width - plateWidth) / 2, face.Y + 6, plateWidth, TitleHeight);
        var titleShade = ModContent.Request<Texture2D>(JournalUiTextures.ClassTitleShade).Value;
        var titleFrame = ModContent.Request<Texture2D>(JournalUiTextures.ClassTitleFrame).Value;
        JournalNineSliceRenderer.Draw(spriteBatch, titleShade, plate, TitleCornerSize, TitleCornerSize, colors.TitleShade);
        JournalNineSliceRenderer.Draw(spriteBatch, titleFrame, plate, TitleCornerSize, TitleCornerSize, JournalUiTheme.SteelFrameTint);
    }
}
