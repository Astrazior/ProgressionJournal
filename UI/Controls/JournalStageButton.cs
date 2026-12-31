using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Terraria;
using Terraria.GameContent;

namespace ProgressionJournal.UI.Controls;

public sealed class JournalStageButton : JournalHoverPanel
{
    private readonly List<(HeadTextureKind Kind, int Slot)> _headSlots = [];
    private string _tooltipText = string.Empty;
    private bool _isInteractable = true;
    private bool _isActive;

    private enum HeadTextureKind
    {
        Boss,
        Town,
        Item
    }

    public JournalStageButton(Action onClick)
    {
        SetPadding(0f);
        SetStyle(JournalUiTheme.GetStageButtonStyle(active: false));

        OnLeftClick += (_, _) =>
        {
            if (_isInteractable)
            {
                onClick();
            }
        };
    }

    public void SetTooltip(string tooltipText)
    {
        _tooltipText = tooltipText;
    }

    public void SetInteractable(bool isInteractable)
    {
        _isInteractable = isInteractable;
    }

    public void SetBossHeadDisplay(params int[] bossHeadSlots)
    {
        _headSlots.Clear();
        foreach (var bossHeadSlot in bossHeadSlots)
        {
            _headSlots.Add((HeadTextureKind.Boss, bossHeadSlot));
        }
    }

    public void SetNpcHeadDisplay(int npcHeadSlot)
    {
        _headSlots.Clear();
        _headSlots.Add((HeadTextureKind.Town, npcHeadSlot));
    }

    public void SetItemDisplay(int itemType)
    {
        _headSlots.Clear();
        _headSlots.Add((HeadTextureKind.Item, itemType));
    }

    public void SetStyle(JournalButtonStyle style)
    {
        _isActive = style == JournalUiTheme.GetStageButtonStyle(active: true);
        BackgroundColor = style.Background;
        BorderColor = style.Border;
    }

    protected override void DrawSelf(SpriteBatch spriteBatch)
    {
        var canHighlight = _isInteractable && IsMouseHovering;
        JournalStageButtonRenderer.Draw(
            spriteBatch,
            GetDimensions().ToRectangle(),
            _isActive,
            canHighlight,
            _isInteractable);

        if (IsMouseHovering && !string.IsNullOrWhiteSpace(_tooltipText))
        {
            Main.hoverItemName = _tooltipText;
        }

        if (_headSlots.Count == 0)
        {
            return;
        }

        var dimensions = GetInnerDimensions();
        var maxWidth = Math.Max(0f, dimensions.Width - JournalUiMetrics.StageButtonIconPadding * 2f);
        var maxHeight = Math.Max(0f, dimensions.Height - JournalUiMetrics.StageButtonIconPadding * 2f);
        if (maxWidth <= 0f || maxHeight <= 0f)
        {
            return;
        }

        var slotWidth = (maxWidth + JournalUiMetrics.StageButtonIconOverlap * (_headSlots.Count - 1)) / _headSlots.Count;
        if (slotWidth <= 0f)
        {
            return;
        }

        var totalWidth = slotWidth * _headSlots.Count - JournalUiMetrics.StageButtonIconOverlap * (_headSlots.Count - 1);
        var startX = dimensions.Center().X - totalWidth * 0.5f + slotWidth * 0.5f;
        var iconColor = _isInteractable ? JournalUiTheme.GetStageIconColor(canHighlight) : Color.Black;

        for (var index = 0; index < _headSlots.Count; index++)
        {
            if (!TryGetHeadTexture(_headSlots[index], out var texture))
            {
                continue;
            }

            var iconWidth = texture.Width;
            var iconHeight = texture.Height;
            var scale = MathF.Min(slotWidth / iconWidth, maxHeight / iconHeight);
            scale = MathF.Min(scale, JournalUiMetrics.StageIconMaxScale);

            var drawPosition = new Vector2(startX + index * (slotWidth - JournalUiMetrics.StageButtonIconOverlap), dimensions.Center().Y - 1f);
            var origin = new Vector2(iconWidth * 0.5f, iconHeight * 0.5f);

            if (_isInteractable && JournalUiTheme.DrawDropShadows)
            {
                spriteBatch.Draw(texture, drawPosition + Vector2.One, null, JournalUiTheme.IconShadow, 0f, origin, scale, SpriteEffects.None, 0f);
            }

            spriteBatch.Draw(texture, drawPosition, null, iconColor, 0f, origin, scale, SpriteEffects.None, 0f);
        }
    }

    private static bool TryGetHeadTexture((HeadTextureKind Kind, int Slot) head, out Texture2D texture)
    {
        switch (head.Kind)
        {
            case HeadTextureKind.Boss when head.Slot >= 0 && head.Slot < TextureAssets.NpcHeadBoss.Length:
                texture = TextureAssets.NpcHeadBoss[head.Slot].Value;
                return true;

            case HeadTextureKind.Town when head.Slot >= 0 && head.Slot < TextureAssets.NpcHead.Length:
                texture = TextureAssets.NpcHead[head.Slot].Value;
                return true;

            case HeadTextureKind.Item when head.Slot > 0 && head.Slot < TextureAssets.Item.Length:
                texture = TextureAssets.Item[head.Slot].Value;
                return true;

            default:
                texture = null!;
                return false;
        }
    }
}
