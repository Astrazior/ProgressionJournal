using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Terraria.ModLoader;
using static ProgressionJournal.UI.Visuals.Styles.JournalUiMetrics.StageButton;

namespace ProgressionJournal.UI.Visuals.Renderers;

internal static class JournalStageButtonRenderer
{
    public static void Draw(
        SpriteBatch spriteBatch,
        Rectangle bounds,
        JournalButtonStyle style,
        bool active,
        bool hovered,
        bool interactable)
    {
        if (bounds.Width <= 0 || bounds.Height <= 0)
        {
            return;
        }

        if (active)
        {
            bounds.Offset(0, -1);
        }

        var colors = JournalUiTheme.GetStageFrameStyle(style, active, hovered, interactable);
        var frameTexture = ModContent.Request<Texture2D>(JournalUiTextures.StageControlFrame).Value;
        var backgroundTexture = ModContent.Request<Texture2D>(JournalUiTextures.VolumetricPanelBackground).Value;

        var shadow = bounds;
        shadow.Offset(active ? 2 : 3, active ? 3 : 4);
        JournalNineSliceRenderer.Draw(
            spriteBatch,
            frameTexture,
            shadow,
            SourceCornerSize,
            DestinationCornerSize,
            colors.Shadow);

        var face = bounds;
        face.Inflate(-FaceInset, -FaceInset);
        if (face is { Width: > 0, Height: > 0 })
        {
            spriteBatch.Draw(backgroundTexture, face, colors.Face);
        }

        JournalNineSliceRenderer.Draw(
            spriteBatch,
            frameTexture,
            bounds,
            SourceCornerSize,
            DestinationCornerSize,
            colors.Frame);

        if (active && face is { Width: > 0, Height: > 0 })
        {
            spriteBatch.Draw(backgroundTexture, face, colors.SelectedFace);
        }
    }
}
