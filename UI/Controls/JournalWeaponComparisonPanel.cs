using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Terraria;
using Terraria.GameContent.UI.Elements;
using Terraria.Localization;
using Terraria.ModLoader;
using Terraria.UI;

namespace ProgressionJournal.UI.Controls;

internal sealed class JournalWeaponComparisonPanel : JournalVolumetricPanel
{
    private const string TextPrefix = "Mods.ProgressionJournal.UI.Comparison";
    private readonly UIText _title;
    private readonly JournalIconButton _closeButton;
    private readonly JournalSmoothScrollList _stats = new() { ManualSortMethod = static _ => { }, ListPadding = 4f };
    private readonly UIElement _weapons = new();
    private readonly Action<int> _chooseWeapon;
    private readonly Action<int> _removeWeapon;

    internal JournalWeaponComparisonPanel(Action<int> chooseWeapon, Action<int> removeWeapon, Action close)
    {
        _chooseWeapon = chooseWeapon;
        _removeWeapon = removeWeapon;
        SetPadding(0f);
        BackgroundColor = JournalUiTheme.PanelBackground;
        BorderColor = JournalUiTheme.PanelBorder;

        _title = AddLabel(this, string.Empty, 10f, 0f, 0.86f, JournalUiTheme.SectionHeaderText);
        _closeButton = JournalUiElementFactory.CreateIconButton(
            JournalUiTextures.Close, JournalUiMetrics.DialogCloseSize, JournalUiMetrics.DialogCloseSize, close, 1f);
        _closeButton.Left.Set(-30f, 1f);
        _closeButton.Top.Set(6f, 0f);
        Append(_closeButton);

        _weapons.Width.Set(0f, 1f);
        _weapons.Top.Set(40f, 0f);
        _weapons.Height.Set(80f, 0f);
        Append(_weapons);

        const float statsTop = 122f;
        _stats.Top.Set(statsTop, 0f);
        _stats.Width.Set(0f, 1f);
        _stats.Height.Set(-statsTop - 10f, 1f);
        Append(_stats);
        // UIList needs a scroll position for short windows, but no visible track.
        _stats.SetScrollbar(new UIScrollbar());
    }

    internal void ClearWeapons()
    {
        _weapons.RemoveAllChildren();
        _stats.Clear();
    }

    internal void ShowWeapons(Item? first, Item? second)
    {
        ClearWeapons();
        _title.SetText(Language.GetTextValue(TextPrefix + "Title"));
        _closeButton.SetHoverText(Language.GetTextValue("Mods.ProgressionJournal.UI.ProfileClose"));
        AddWeapon(first, 0, -0.25f);
        AddWeapon(second, 1, 0.25f);

        var left = first is null ? null : WeaponStats.Read(first);
        var right = second is null ? null : WeaponStats.Read(second);
        AddStat("Damage", left?.Damage, right?.Damage);
        AddStat("Crit", left?.Crit, right?.Crit, "%");
        AddStat("Time", left?.Seconds, right?.Seconds, lowerIsBetter: true);
        AddStat("Knockback", left?.Knockback, right?.Knockback, lowerIsBetter: null);
        AddStat("Mana", left?.Mana, right?.Mana, lowerIsBetter: true);
        _stats.JumpTo(0f);
    }

    private void AddWeapon(Item? item, int index, float offset)
    {
        var icon = new WeaponIcon(item) { HAlign = 0.5f };
        icon.Width.Set(JournalUiMetrics.BuildSlotSize, 0f);
        icon.Height.Set(JournalUiMetrics.BuildSlotSize, 0f);
        icon.Left.Set(0f, offset);
        if (item is null)
        {
            icon.OnLeftClick += (_, _) => _chooseWeapon(index);
        }
        else
        {
            icon.OnRightClick += (_, _) => _removeWeapon(index);
        }

        _weapons.Append(icon);
        var name = item?.HoverName ?? Language.GetTextValue(TextPrefix + "Choose");
        const float scale = 0.71f;
        AddLabel(_weapons, JournalTextUtilities.TrimToPixelWidth(name, Width.Pixels / 2f - 12f, scale),
            58f, offset, scale, JournalUiTheme.RootTitleText);
    }

    private sealed class WeaponIcon(Item? item) : UIElement
    {
        protected override void DrawSelf(SpriteBatch spriteBatch)
        {
            var center = GetDimensions().ToRectangle().Center.ToVector2();
            if (item is null)
            {
                Utils.DrawBorderString(spriteBatch, "+", center,
                    IsMouseHovering ? Color.White : JournalUiTheme.SectionHeaderText, 1.45f, 0.5f, 0.5f);
                if (IsMouseHovering)
                {
                    JournalTooltip.Request(Language.GetTextValue(TextPrefix + "PickerHint"));
                }

                return;
            }

            ItemSlot.DrawItemIcon(item.Clone(), ItemSlot.Context.TrashItem, spriteBatch, center,
                1f, JournalUiMetrics.ItemSlot.ItemSizeLimit, Color.White);
            if (IsMouseHovering)
            {
                JournalItemTooltip.Show(item.Clone(), actionKey: TextPrefix + "Remove");
            }
        }
    }

    private void AddStat(string key, float? left, float? right, string suffix = "", bool? lowerIsBetter = false)
    {
        if (left is null && right is null)
        {
            return;
        }

        var row = new UIElement();
        row.Width.Set(0f, 1f);
        row.Height.Set(42f, 0f);
        AddLabel(row, Language.GetTextValue(TextPrefix + key), 1f, 0f, 0.72f, JournalUiTheme.ContentDescriptionText);
        var leftColor = JournalUiTheme.RootTitleText;
        var rightColor = JournalUiTheme.RootTitleText;
        if (lowerIsBetter.HasValue && left.HasValue && right.HasValue && left != right)
        {
            var leftWins = lowerIsBetter.Value ? left < right : left > right;
            leftColor = leftWins ? JournalUiTheme.BuildSuccess : JournalUiTheme.BuildError;
            rightColor = leftWins ? JournalUiTheme.BuildError : JournalUiTheme.BuildSuccess;
        }

        AddLabel(row, Format(left), 20f, -0.25f, 0.84f, leftColor);
        AddLabel(row, Format(right), 20f, 0.25f, 0.84f, rightColor);
        _stats.Add(row);

        string Format(float? value) => value.HasValue ? $"{value:0.##}{suffix}" : "—";
    }

    private static UIText AddLabel(UIElement parent, string text, float top, float offset, float scale, Color color)
    {
        var label = new UIText(text, scale) { HAlign = 0.5f, TextColor = color, IgnoresMouseInteraction = true };
        label.Left.Set(0f, offset);
        label.Top.Set(top, 0f);
        parent.Append(label);
        return label;
    }

    private sealed record WeaponStats(int Damage, int? Crit, float? Seconds, float Knockback, int? Mana)
    {
        internal static WeaponStats? Read(Item item)
        {
            try
            {
                var player = Main.LocalPlayer;
                return new WeaponStats(
                    player.GetWeaponDamage(item, forTooltip: true),
                    item.DamageType.UseStandardCritCalcs && item.DamageType.ShowStatTooltipLine(player, "CritChance")
                        ? player.GetWeaponCrit(item) : null,
                    item.useAnimation > 0 ? CombinedHooks.TotalAnimationTime(item.useAnimation, player, item) / 60f : null,
                    MathF.Round(player.GetWeaponKnockback(item), 2),
                    item.mana > 0 ? player.GetManaCost(item) : null);
            }
            catch (Exception exception)
            {
                ProgressionJournal.Instance?.Logger.Debug($"Could not compare weapon {item.type}.", exception);
                return null;
            }
        }
    }
}
