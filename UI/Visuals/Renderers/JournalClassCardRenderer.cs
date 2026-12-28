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
        var shadow = bounds;
        shadow.Offset(selected ? 3 : 4, selected ? 4 : 6);
        JournalNineSliceRenderer.Draw(
            spriteBatch,
            frameTexture,
            shadow,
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

        var plate = new Rectangle(face.X + 11, face.Y + 6, face.Width - 22, 28);
        if (plate is { Width: > 0, Height: > 0 })
        {
            var titleShadeTexture = ModContent.Request<Texture2D>(JournalUiTextures.ClassTitleShade).Value;
            JournalNineSliceRenderer.Draw(
                spriteBatch,
                titleShadeTexture,
                plate,
                TitleShadeSourceCornerSize,
                TitleShadeDestinationCornerSize,
                colors.TitleShade);
        }
    }
}
