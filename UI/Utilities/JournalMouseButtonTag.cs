using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using ReLogic.Content;
using Terraria.ModLoader;
using Terraria.UI.Chat;

namespace ProgressionJournal.UI.Utilities;

internal sealed class JournalMouseButtonTag : ITagHandler
{
    internal const string Name = "pjmouse";
    internal const string Left = "[" + Name + ":left]";
    internal const string Right = "[" + Name + ":right]";

    private readonly Asset<Texture2D> _left =
        ModContent.Request<Texture2D>(JournalUiTextures.MouseLeft, AssetRequestMode.ImmediateLoad);
    private readonly Asset<Texture2D> _right =
        ModContent.Request<Texture2D>(JournalUiTextures.MouseRight, AssetRequestMode.ImmediateLoad);

    public TextSnippet Parse(string text, Color baseColor = default, string? options = null) => text switch
    {
        "left" => new MouseButtonSnippet(_left),
        "right" => new MouseButtonSnippet(_right),
        _ => new TextSnippet(text, baseColor)
    };

    private sealed class MouseButtonSnippet(Asset<Texture2D> texture) : TextSnippet(string.Empty, Color.White)
    {
        public override bool UniqueDraw(
            bool justCheckingString,
            out Vector2 size,
            SpriteBatch spriteBatch,
            Vector2 position = default,
            Color color = default,
            float scale = 1f)
        {
            size = new Vector2(24f * scale);
            // The pixel art already has an outline. Skip the text shadow passes.
            if (justCheckingString || color is { R: 0, G: 0, B: 0 })
            {
                return true;
            }

            var icon = texture.Value;
            spriteBatch.Draw(icon, position, null, Color.White, 0f, Vector2.Zero,
                size.X / icon.Width, SpriteEffects.None, 0f);
            return true;
        }
    }
}
