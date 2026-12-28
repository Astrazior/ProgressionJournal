using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using ReLogic.Content;
using Terraria;
using Terraria.GameContent.UI.Elements;
using static ProgressionJournal.UI.Visuals.Styles.JournalUiMetrics.IconTextButton;

namespace ProgressionJournal.UI.Controls;

public sealed class JournalIconTextButton : JournalHoverPanel
{
    private Asset<Texture2D> _iconTexture;
    private Rectangle? _iconSourceRectangle;
    private readonly UIText _label;
    private JournalButtonStyle _style;
    private string? _hoverText;
    private bool _useProfileFrame;

    public JournalIconTextButton(
        Asset<Texture2D> iconTexture,
        string text,
        float textScale,
        Action onClick,
        Rectangle? iconSourceRectangle = null)
    {
        _iconTexture = iconTexture;
        _iconSourceRectangle = iconSourceRectangle;
        SetPadding(0f);

        _label = new UIText(text, textScale)
        {
            VAlign = 0.5f
        };
        _label.Left.Set(TextLeft, 0f);
        _label.Width.Set(-(TextLeft + TextRight), 1f);
        Append(_label);

        SetStyle(JournalUiTheme.GetDefaultTextButtonStyle());
        OnLeftClick += (_, _) => onClick();
    }

    public void SetText(string text) => _label.SetText(text);

    public void SetIcon(Asset<Texture2D> iconTexture, Rectangle? sourceRectangle = null)
    {
        _iconTexture = iconTexture;
        _iconSourceRectangle = sourceRectangle;
    }

    public void SetHoverText(string hoverText) => _hoverText = hoverText;

    public void EnableProfileFrame() => _useProfileFrame = true;

    public void SetStyle(JournalButtonStyle style)
    {
        _style = style;
        BackgroundColor = style.Background;
        BorderColor = style.Border;
        _label.TextColor = style.Text;
    }

    protected override void DrawSelf(SpriteBatch spriteBatch)
    {
        var style = JournalUiTheme.GetButtonState(_style, IsMouseHovering);
        BackgroundColor = style.Background;
        BorderColor = style.Border;
        _label.TextColor = style.Text;

        if (_useProfileFrame)
        {
            JournalNavigationButtonRenderer.DrawProfile(
                spriteBatch,
                GetDimensions().ToRectangle(),
                _style,
                IsMouseHovering);
        }
        else
        {
            base.DrawSelf(spriteBatch);
        }

        var dimensions = GetDimensions().ToRectangle();
        var texture = _iconTexture.Value;
        var sourceWidth = _iconSourceRectangle?.Width ?? texture.Width;
        var sourceHeight = _iconSourceRectangle?.Height ?? texture.Height;
        var scale = MathF.Min(IconSize / sourceWidth, IconSize / sourceHeight);
        var iconCenter = new Vector2(dimensions.X + IconPaddingLeft + IconSize * 0.5f, dimensions.Center.Y);
        var drawColor = IsMouseHovering ? JournalUiTheme.IconHoverTint : JournalUiTheme.IconTint;

        spriteBatch.Draw(
            texture,
            iconCenter,
            _iconSourceRectangle,
            drawColor,
            0f,
            new Vector2(sourceWidth * 0.5f, sourceHeight * 0.5f),
            scale,
            SpriteEffects.None,
            0f);

        if (IsMouseHovering && !string.IsNullOrWhiteSpace(_hoverText))
        {
            Main.hoverItemName = _hoverText;
        }
    }
}
