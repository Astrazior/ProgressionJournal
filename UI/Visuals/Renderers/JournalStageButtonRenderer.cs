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
        bool active,
        bool hovered,
        bool interactable)
    {
        if (bounds.Width <= 0 || bounds.Height <= 0)
        {
            return;
        }

        var selected = active && interactable;
        if (selected)
        {
            bounds.Offset(0, -1);
        }

        var path = JournalUiTheme.GetStageButtonTexture(active, hovered, interactable);
        var texture = ModContent.Request<Texture2D>(path).Value;

        JournalNineSliceRenderer.DrawShadow(
            spriteBatch,
            texture,
            bounds,
            SourceCornerSize,
            DestinationCornerSize,
            JournalUiTheme.GetStageButtonShadow(active, interactable));

        JournalNineSliceRenderer.Draw(
            spriteBatch,
            texture,
            bounds,
            SourceCornerSize,
            DestinationCornerSize,
            Color.White);
    }
}
