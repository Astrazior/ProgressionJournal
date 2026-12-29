using Microsoft.Xna.Framework;

namespace ProgressionJournal.UI.Visuals.Styles;

public static partial class JournalUiTheme
{
    internal static readonly Color DimOverlay = new(7, 7, 9, 190);
    internal static readonly Color WindowFrameBase = Color.White;
    internal static readonly Color SteelFrameTint = Color.White;

    // Vanilla track pixels #495EAB and #2B3865 become charcoal after multiplication.
    internal static readonly Color ScrollbarTrack = new(133, 109, 66);
    private static readonly Color ScrollbarHandle = new(181, 187, 195);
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

    internal static Color GetTooltipTint(Color accent, float strength) => Color.Lerp(SlotFrameTint, accent, strength);

    internal static Color GetScrollbarHandleColor(bool highlighted) => highlighted ? SectionHeaderText : ScrollbarHandle;

    internal static Color GetHelpMarkerColor(bool hovered, bool dimmed = false) =>
        hovered ? Color.White : dimmed ? SectionHeaderText * 0.8f : SectionHeaderText;

    internal static JournalPanelStyle GetPanelTints(Color background, Color border, bool preservePalette)
    {
        if (preservePalette)
        {
            return new JournalPanelStyle(background, new Color(border.R, border.G, border.B));
        }

        return new JournalPanelStyle(background, Color.Lerp(SteelFrameTint, border, 0.10f));
    }

    internal static JournalButtonStyle GetSavedBuildStyle(JournalClassPalette palette) => new(
        Color.Lerp(PanelBackground, palette.Background, 0.48f),
        Color.Lerp(PanelBorder, palette.Border, 0.72f),
        Color.Lerp(palette.Text, Color.White, 0.22f));

    internal static JournalPanelStyle GetBuildPreviewStyle(JournalClassPalette palette) => new(
        Color.Lerp(RootBackground, palette.Background, 0.56f),
        Color.Lerp(palette.Border, palette.Accent, 0.42f));

    // Acquisition headers and their cards share the same accents.
    internal static Color WorldGenerationAccent => SageAccent;
    internal static Color CraftingAccent => AmberAccent;
    internal static Color ShimmerAccent => LilacAccent;
    internal static readonly Color DropAccent = new(216, 144, 139);
    internal static Color ShopAccent => GoldAccent;
    internal static Color FishingAccent => TealAccent;
    internal static readonly Color SourceTokenShadow = Color.Black * 0.42f;

    internal static Color GetAccentTitleColor(Color accent) => Color.Lerp(RootTitleText, accent, 0.36f);

    internal static Color GetConditionTextColor(bool hardmode) =>
        hardmode ? new Color(235, 91, 91) : new Color(238, 204, 94);

    internal static JournalPanelStyle GetSourceCardStyle(Color accent, bool highlighted)
    {
        var background = Color.Lerp(PanelBackground, RootBackground, 0.32f);
        return highlighted
            ? new JournalPanelStyle(Color.Lerp(background, accent, 0.08f), Color.Lerp(PanelFrameTint, accent, 0.16f))
            : new JournalPanelStyle(background, PanelFrameTint);
    }

    internal static JournalPanelStyle GetSourceTokenStyle(bool bestiary, bool hovered)
    {
        var border = bestiary ? WorldGenerationAccent : CraftingAccent;
        var background = Color.Lerp(PanelBackground, border, 0.09f);
        if (hovered)
        {
            background = Color.Lerp(background, Color.White, 0.10f);
            border = Color.Lerp(border, Color.White, 0.24f);
        }

        return new JournalPanelStyle(background, Color.Lerp(PanelFrameTint, border, 0.65f));
    }

    internal static (Color Background, Color Rail, Color Top, Color Bottom, Color Rule) GetCategoryTag(Color accent) =>
        (accent * 0.16f, accent * 0.92f, accent * 0.56f, accent * 0.32f, accent * 0.34f);

    internal static (Color Top, Color Bottom, Color Rule) GetCategoryRail(Color accent) =>
        (accent * 0.48f, accent * 0.28f, accent * 0.34f);
}
