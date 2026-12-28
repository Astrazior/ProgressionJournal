using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using ReLogic.Content;
using Terraria;
using Terraria.GameContent;

namespace ProgressionJournal.UI.Controls;

public sealed class JournalIconButton : JournalHoverPanel
{
    private Asset<Texture2D> _iconTexture;
    private readonly float _iconScale;
    private readonly float _iconRotation;
    private string? _hoverText;
    private bool _showChrome;
    private bool _showSlotChrome;
    private bool _showCloseStyle;
    private Color? _flatHoverColor;
    private string _badgeText = string.Empty;
    private JournalButtonStyle _chromeStyle = JournalUiTheme.GetDefaultTextButtonStyle();

    public JournalIconButton(Asset<Texture2D> iconTexture, float iconScale, Action onClick, float iconRotation = 0f)
    {
        _iconTexture = iconTexture;
        _iconScale = iconScale;
        _iconRotation = iconRotation;
        SetPadding(0f);
        SetStyle(JournalUiTheme.GetDefaultTextButtonStyle());
        OnLeftClick += (_, _) => onClick();
    }

    public void SetStyle(JournalButtonStyle style)
    {
        BackgroundColor = Color.Transparent;
        BorderColor = Color.Transparent;
    }

    public void SetHoverText(string hoverText)
    {
        _hoverText = hoverText;
    }

    public void SetIcon(Asset<Texture2D> iconTexture)
    {
        _iconTexture = iconTexture;
    }

    public void EnableChrome(JournalButtonStyle style)
    {
        _showChrome = true;
        _chromeStyle = style;
    }

    public void EnableSlotChrome(JournalButtonStyle style)
    {
        _showSlotChrome = true;
        _chromeStyle = style;
    }

    public void EnableCloseStyle()
    {
        _showCloseStyle = true;
        _flatHoverColor = JournalUiTheme.CloseIconHover;
    }

    public void EnableFlatGlyphStyle(Color hoverColor)
    {
        _flatHoverColor = hoverColor;
    }

    public void SetBadgeText(string text)
    {
        _badgeText = text;
    }

    protected override void DrawSelf(SpriteBatch spriteBatch)
    {
        var dimensions = GetDimensions().ToRectangle();
        if (_showSlotChrome && !_showCloseStyle)
        {
            JournalItemSlotRenderer.DrawBackground(
                spriteBatch,
                dimensions,
                _chromeStyle.Border,
                IsMouseHovering,
                emphasizeOuterAccent: true);
        }
        else if (_showChrome && !_showCloseStyle)
        {
            var style = JournalUiTheme.GetButtonState(_chromeStyle, IsMouseHovering);
            BackgroundColor = style.Background;
            BorderColor = style.Border;
            base.DrawSelf(spriteBatch);
        }

        var texture = _iconTexture.Value;
        var availableWidth = Math.Max(1f, dimensions.Width - JournalUiMetrics.ButtonIconPadding * 2f);
        var availableHeight = Math.Max(1f, dimensions.Height - JournalUiMetrics.ButtonIconPadding * 2f);
        var scale = MathF.Min(availableWidth / texture.Width, availableHeight / texture.Height) * _iconScale;
        if (IsMouseHovering && !_flatHoverColor.HasValue)
        {
            var glowScale = scale * JournalUiMetrics.IconGlowScale;
            var glowColor = JournalUiTheme.IconGlow;
            var center = dimensions.Center.ToVector2();
            var origin = new Vector2(texture.Width * 0.5f, texture.Height * 0.5f);

            spriteBatch.Draw(texture, center + new Vector2(-1f, 0f), null, glowColor, _iconRotation, origin, glowScale, SpriteEffects.None, 0f);
            spriteBatch.Draw(texture, center + new Vector2(1f, 0f), null, glowColor, _iconRotation, origin, glowScale, SpriteEffects.None, 0f);
            spriteBatch.Draw(texture, center + new Vector2(0f, -1f), null, glowColor, _iconRotation, origin, glowScale, SpriteEffects.None, 0f);
            spriteBatch.Draw(texture, center + new Vector2(0f, 1f), null, glowColor, _iconRotation, origin, glowScale, SpriteEffects.None, 0f);
            scale *= JournalUiMetrics.IconHoverScale;
        }

        var drawColor = _flatHoverColor.HasValue && IsMouseHovering
            ? _flatHoverColor.Value
            : JournalUiTheme.IconTint;
        var drawOrigin = new Vector2(texture.Width * 0.5f, texture.Height * 0.5f);

        spriteBatch.Draw(
            texture,
            dimensions.Center.ToVector2(),
            null,
            drawColor,
            _iconRotation,
            drawOrigin,
            scale,
            SpriteEffects.None,
            0f);

        if (!string.IsNullOrWhiteSpace(_badgeText))
        {
            Utils.DrawBorderStringFourWay(
                spriteBatch,
                FontAssets.MouseText.Value,
                _badgeText,
                dimensions.Right - 9f,
                dimensions.Bottom - 13f,
                JournalUiTheme.IconBadgeText,
                JournalUiTheme.TextOutline,
                Vector2.Zero,
                JournalUiMetrics.IconBadgeTextScale);
        }

        if (IsMouseHovering && !string.IsNullOrWhiteSpace(_hoverText))
        {
            Main.hoverItemName = _hoverText;
        }
    }
}
