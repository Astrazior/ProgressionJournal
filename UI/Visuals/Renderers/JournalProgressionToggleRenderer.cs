using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using ReLogic.Content;
using Terraria.ModLoader;

namespace ProgressionJournal.UI.Visuals.Renderers;

internal static class JournalProgressionToggleRenderer
{
    private static readonly Asset<Texture2D> OffTexture =
        ModContent.Request<Texture2D>(JournalUiTextures.ProgressionModeOff);
    private static readonly Asset<Texture2D> OnTexture =
        ModContent.Request<Texture2D>(JournalUiTextures.ProgressionModeOn);

    public static void Draw(
        SpriteBatch spriteBatch,
        Rectangle bounds,
        JournalButtonStyle style,
        bool enabled,
        bool hovered)
    {
        var texture = (enabled ? OnTexture : OffTexture).Value;

        if (JournalUiTheme.DrawDropShadows)
        {
            var shadow = bounds;
            shadow.Offset(1, 1);
            spriteBatch.Draw(texture, shadow, JournalUiTheme.ProgressionToggleShadow);
        }

        spriteBatch.Draw(texture, bounds, JournalUiTheme.GetProgressionToggleTint(style, hovered));
    }
}
