using Microsoft.Xna.Framework;

namespace ProgressionJournal.UI.Visuals.Styles;

public static partial class JournalUiTheme
{
    internal static readonly Color DimOverlay = new(4, 8, 14, 190);
    internal static readonly Color ScrollbarTrack = new(72, 78, 86);
    internal static readonly Color TextInputHint = Color.Gray;
    internal static readonly Color TextInputValue = Color.White;
    internal static readonly Color TextOutline = Color.Black;
    internal static readonly Color HeaderOutline = Color.Black * 0.7f;
    internal static readonly Color CategoryOutline = Color.Black * 0.65f;
    internal static readonly Color TooltipShadow = Color.Black * 0.48f;
    internal static readonly Color TooltipDefenseText = Color.White;
    internal static readonly Color BuildSaveMessage = new(224, 146, 146);
    internal static readonly JournalPanelStyle ConditionPanel = new(new Color(39, 45, 49), Color.White);
    internal static Color WindowBackground => RootBackground * RootBackgroundOpacity;
    internal static Color PanelShadow => ItemSlotOuterShadow * 0.78f;
    internal static JournalPanelStyle BuildPickerMenu => new(RootBackground * 0.96f, Color.Transparent);

    internal const float TooltipAccentStrength = 0.10f;
    internal const float TooltipBonusAccentStrength = 0.12f;

    internal static Color GetTooltipTint(Color accent, float strength) => Color.Lerp(Color.White, accent, strength);

    internal static Color GetScrollbarHandleColor(bool highlighted) => highlighted ? Color.White : Color.White * 0.85f;

    internal static Color GetHelpMarkerColor(bool hovered, bool dimmed = false) =>
        hovered ? Color.White : dimmed ? SectionHeaderText * 0.8f : SectionHeaderText;

    internal static JournalPanelStyle GetPanelTints(Color background, Color border, bool preservePalette)
    {
        if (preservePalette)
        {
            return new JournalPanelStyle(background, new Color(border.R, border.G, border.B));
        }

        var stoneBorder = Color.Lerp(border, new Color(92, 88, 82), 0.35f);
        var stoneBackground = Color.Lerp(background, new Color(54, 52, 49), 0.25f);
        return new JournalPanelStyle(
            Color.Lerp(stoneBackground, Color.White, 0.055f),
            Color.Lerp(Color.White, stoneBorder, 0.08f));
    }

    internal static JournalButtonStyle GetSavedBuildStyle(JournalClassPalette palette) => new(
        Color.Lerp(PanelBackground, palette.Background, 0.48f),
        Color.Lerp(PanelBorder, palette.Border, 0.72f),
        Color.Lerp(palette.Text, Color.White, 0.22f));

    internal static JournalPanelStyle GetBuildPreviewStyle(JournalClassPalette palette) => new(
        Color.Lerp(RootBackground, palette.Background, 0.56f),
        Color.Lerp(palette.Border, palette.Accent, 0.42f));

    // Acquisition headers and their cards share the same accents.
    internal static readonly Color WorldGenerationAccent = new(104, 184, 132);
    internal static readonly Color CraftingAccent = new(220, 174, 92);
    internal static readonly Color ShimmerAccent = new(166, 126, 224);
    internal static readonly Color DropAccent = new(205, 116, 118);
    internal static readonly Color ShopAccent = new(232, 198, 92);
    internal static readonly Color FishingAccent = new(92, 176, 218);
    internal static readonly Color SourceTokenShadow = Color.Black * 0.42f;

    internal static Color GetSourceTitleColor(Color accent) => Color.Lerp(RootTitleText, accent, 0.24f);

    internal static Color GetConditionTextColor(bool hardmode) =>
        hardmode ? new Color(235, 91, 91) : new Color(238, 204, 94);

    internal static JournalPanelStyle GetSourceCardStyle(Color accent, bool highlighted)
    {
        var background = Color.Lerp(RootBackground, PanelBackground, 0.34f);
        return highlighted
            ? new JournalPanelStyle(Color.Lerp(background, accent, 0.08f), Color.Lerp(Color.White, accent, 0.06f))
            : new JournalPanelStyle(background, Color.White);
    }

    internal static JournalPanelStyle GetSourceTokenStyle(bool bestiary, bool hovered)
    {
        var background = bestiary ? new Color(17, 39, 39) : new Color(42, 34, 20);
        var border = bestiary ? new Color(82, 166, 153) : new Color(210, 165, 73);
        if (hovered)
        {
            background = Color.Lerp(background, Color.White, 0.10f);
            border = Color.Lerp(border, Color.White, 0.24f);
        }

        return new JournalPanelStyle(background, Color.Lerp(Color.White, border, 0.65f));
    }

    internal static (Color Background, Color Rail, Color Top, Color Bottom, Color Rule) GetCategoryTag(Color accent) =>
        (accent * 0.16f, accent * 0.92f, accent * 0.56f, accent * 0.32f, accent * 0.34f);

    internal static (Color Top, Color Bottom, Color Rule) GetCategoryRail(Color accent) =>
        (accent * 0.48f, accent * 0.28f, accent * 0.34f);
}
