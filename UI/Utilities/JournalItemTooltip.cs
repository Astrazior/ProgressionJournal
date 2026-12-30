using System.Collections.ObjectModel;
using Microsoft.Xna.Framework;
using Terraria;
using Terraria.GameContent;
using Terraria.Localization;
using Terraria.ModLoader;
using Terraria.UI.Chat;

namespace ProgressionJournal.UI.Utilities;

internal sealed class JournalItemTooltip : GlobalItem
{
    private static Item? _hoveredItem;
    private static string? _actionKey;

    internal static bool ComparisonFull { private get; set; }
    internal static string WeaponActions => ComparisonFull
        ? "Mods.ProgressionJournal.UI.WeaponActionsFull"
        : "Mods.ProgressionJournal.UI.WeaponActions";

    internal static void Show(Item item, string? displayName = null, string? actionKey = null)
    {
        if (displayName is not null)
        {
            item.SetNameOverride(displayName);
        }

        _hoveredItem = item;
        _actionKey = actionKey;
        Main.HoverItem = item;
        Main.hoverItemName = displayName ?? item.HoverName;
        Main.mouseText = true;
    }

    internal static void ShowText(string? text)
    {
        Main.HoverItem = new Item();
        Main.hoverItemName = string.Empty;
        Main.mouseText = true;
        JournalTooltip.Request(text);
    }

    internal static void Clear()
    {
        _hoveredItem = null;
        _actionKey = null;
        ComparisonFull = false;
    }

    public override void ModifyTooltips(Item item, List<TooltipLine> tooltips)
    {
        if (_actionKey is null || !ReferenceEquals(item, _hoveredItem))
        {
            return;
        }

        var title = tooltips.FindIndex(static line => line is { Mod: "Terraria", Name: "ItemName" });
        tooltips.Insert(title < 0 ? tooltips.Count : title + 1, new TooltipLine(Mod, "WeaponActions",
            Language.GetTextValue(_actionKey))
        {
            OverrideColor = JournalUiTheme.SectionHeaderText
        });
    }

    public override bool PreDrawTooltip(Item item, ReadOnlyCollection<TooltipLine> lines, ref int x, ref int y)
    {
        // Only the item instance supplied by a journal control gets this frame.
        if (!ReferenceEquals(item, _hoveredItem))
        {
            return true;
        }

        // Terraria has already drawn its background. Cover it with the journal frame and
        // leave the actual text, rarity colors, inline icons and mod drawing hooks intact.
        const int paddingX = 18;
        const int paddingY = 13;
        var font = FontAssets.MouseText.Value;
        var width = 0f;
        var height = 0f;
        foreach (var line in lines)
        {
            if (!line.Visible)
            {
                continue;
            }

            var size = ChatManager.GetStringSize(font, line.Text, Vector2.One);
            width = Math.Max(width, size.X);
            height += size.Y;
            if (line is { Mod: "Terraria", Name: "OneDropLogo" })
            {
                height += 24f;
            }
        }

        var bounds = new Rectangle(x - paddingX, y - paddingY,
            (int)MathF.Ceiling(width) + paddingX * 2, (int)MathF.Ceiling(height) + paddingY * 2);
        bounds.X = Math.Clamp(bounds.X, 0, Math.Max(0, Main.screenWidth - bounds.Width));
        bounds.Y = Math.Clamp(bounds.Y, 0, Math.Max(0, Main.screenHeight - bounds.Height));
        x = bounds.X + paddingX;
        y = bounds.Y + paddingY;
        JournalTooltipRenderer.DrawPanel(Main.spriteBatch, bounds, JournalUiTheme.PresetPanelBorder);
        return true;
    }
}
