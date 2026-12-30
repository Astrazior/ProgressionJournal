using Microsoft.Xna.Framework.Graphics;
using Terraria;
using Terraria.Localization;
using Terraria.UI;

namespace ProgressionJournal.UI.Controls;

public sealed class JournalBuildCandidateSlot : UIElement
{
    private readonly Item _item;
    private readonly bool _selected;
    private readonly bool _disabled;

    public JournalBuildCandidateSlot(
        Item item,
        bool selected,
        bool disabled,
        Action onClick,
        Action? onRightClick = null)
    {
        _item = item.Clone();
        _selected = selected;
        _disabled = disabled;
        Width.Set(JournalUiMetrics.BuildSlotSize, 0f);
        Height.Set(JournalUiMetrics.BuildSlotSize, 0f);
        OnLeftClick += (_, _) =>
        {
            if (!_disabled)
            {
                onClick();
            }
        };
        OnRightClick += (_, _) =>
        {
            if (!_disabled)
            {
                onRightClick?.Invoke();
            }
        };
    }

    protected override void DrawSelf(SpriteBatch spriteBatch)
    {
        base.DrawSelf(spriteBatch);

        var oldScale = Main.inventoryScale;
        var displayItem = _item.Clone();
        try
        {
            if (!JournalItemUtilities.IsValidItemId(displayItem.type))
            {
                return;
            }

            Main.instance.LoadItem(displayItem.type);
            Main.inventoryScale = 1f;
            JournalItemSlotRenderer.Draw(
                spriteBatch,
                displayItem,
                GetInnerDimensions().ToRectangle(),
                _selected ? JournalUiTheme.InventoryButtonActiveGlow : JournalUiTheme.ItemSlotDefaultAccent,
                IsMouseHovering && !_disabled,
                _disabled);
        }
        finally
        {
            Main.inventoryScale = oldScale;
        }

        if (!IsMouseHovering)
        {
            return;
        }

        var hoverItem = _item.Clone();
        if (_disabled)
        {
            hoverItem.SetNameOverride($"{hoverItem.HoverName} ({Language.GetTextValue("Mods.ProgressionJournal.UI.BuildPickerAlreadySelected")})");
        }

        JournalItemTooltip.Show(hoverItem);
    }
}
