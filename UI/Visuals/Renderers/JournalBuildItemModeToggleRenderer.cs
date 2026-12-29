using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using static ProgressionJournal.UI.Visuals.Styles.JournalUiMetrics.BuildItemModeToggle;

namespace ProgressionJournal.UI.Visuals.Renderers;

internal static class JournalBuildItemModeToggleRenderer
{
    public static void Draw(
        SpriteBatch spriteBatch,
        Rectangle bounds,
        bool allItemsEnabled,
        bool hovered)
    {
        var iconTop = bounds.Center.Y - IconSize / 2;
        var stageBounds = new Rectangle(bounds.Left + IconInset, iconTop, IconSize, IconSize);
        var allBounds = new Rectangle(bounds.Right - IconInset - IconSize, iconTop, IconSize, IconSize);
        var switchBounds = new Rectangle(
            bounds.Center.X - SwitchSize / 2, bounds.Center.Y - SwitchSize / 2, SwitchSize, SwitchSize);

        spriteBatch.Draw(JournalUiTextures.Build.Stage.Value, stageBounds,
            JournalUiTheme.GetBuildModeIconColor(!allItemsEnabled, hovered));
        JournalProgressionToggleRenderer.Draw(
            spriteBatch, switchBounds, JournalUiTheme.GetDefaultTextButtonStyle(), allItemsEnabled, hovered);
        spriteBatch.Draw(JournalUiTextures.Build.All.Value, allBounds,
            JournalUiTheme.GetBuildModeIconColor(allItemsEnabled, hovered));
    }
}
