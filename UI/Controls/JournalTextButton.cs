using Microsoft.Xna.Framework.Graphics;
using Terraria;
using Terraria.GameContent.UI.Elements;

namespace ProgressionJournal.UI.Controls;

public sealed class JournalTextButton : JournalHoverPanel
{
    private readonly float _textScale;
    private readonly UIText _label;
    private JournalButtonStyle _style;
    private string? _hoverText;
    private bool _useTopTabFrame;
    private bool _topTabActive;
    private bool _useSlotFrame;

    public JournalTextButton(string text, float textScale, Action onClick)
    {
        _textScale = textScale;
        SetPadding(0f);

        _label = CreateLabel(text);
        Append(_label);
        SetStyle(JournalUiTheme.GetDefaultTextButtonStyle());

        OnLeftClick += (_, _) => onClick();
    }

    public void SetText(string text) => _label.SetText(text);

    public void SetHoverText(string hoverText) => _hoverText = hoverText;

    public void EnableTopTabFrame() => _useTopTabFrame = true;

    internal void SetTopTabActive(bool active)
    {
        _topTabActive = active;
        SetStyle(JournalUiTheme.GetTabButtonStyle(active));
    }

    public void EnableSlotFrame() => _useSlotFrame = true;

    public void SetStyle(JournalButtonStyle style)
    {
        _style = style;
        BackgroundColor = style.Background;
        BorderColor = style.Border;
        _label.TextColor = style.Text;
    }

    protected override void DrawSelf(SpriteBatch spriteBatch)
    {
        var style = JournalUiTheme.GetButtonState(_style, IsMouseHovering, preserveTransparentBorder: true);
        BackgroundColor = style.Background;
        BorderColor = style.Border;
        _label.TextColor = style.Text;

        if (_useTopTabFrame)
        {
            JournalNavigationButtonRenderer.DrawOption(
                spriteBatch, GetDimensions().ToRectangle(), _topTabActive, IsMouseHovering);
        }
        else if (_useSlotFrame)
        {
            JournalItemSlotRenderer.DrawBackground(
                spriteBatch,
                GetDimensions().ToRectangle(),
                _style.Border,
                IsMouseHovering,
                emphasizeOuterAccent: true);
        }
        else
        {
            base.DrawSelf(spriteBatch);
        }

        if (IsMouseHovering && !string.IsNullOrWhiteSpace(_hoverText))
        {
            Main.hoverItemName = _hoverText;
        }
    }

    private UIText CreateLabel(string text)
    {
        return new UIText(text, _textScale)
        {
            HAlign = 0.5f,
            VAlign = 0.5f
        };
    }
}

