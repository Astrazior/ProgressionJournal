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
}
