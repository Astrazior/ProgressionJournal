using Microsoft.Xna.Framework;

namespace ProgressionJournal.UI.Visuals.Styles;

public static partial class JournalUiTheme
{
    public static readonly Color InventoryButtonHoverGlow = new(208, 214, 220);
    public static readonly Color InventoryButtonActiveGlow = new(165, 214, 124);
    public static readonly Color InventoryButtonShadow = new(10, 12, 20);
    internal static readonly Color CloseIconHover = new(255, 92, 92);
    internal static readonly Color BackIconHover = new(216, 225, 230);
    internal static readonly Color IconTint = Color.White * 0.95f;
    internal static readonly Color IconHoverTint = Color.White;
    internal static readonly Color IconGlow = Color.White * 0.2f;
    internal static readonly Color IconBadgeText = Color.White;
    internal static readonly Color IconShadow = InventoryButtonShadow * 0.55f;
    internal static readonly Color FilterOptionHover = Color.White * 0.08f;
    internal static Color ProgressionToggleShadow => ItemSlotOuterShadow * 0.76f;

    internal static readonly JournalIconStyle BuildAction = new(Color.White, Color.White);
    internal static readonly JournalIconStyle DeleteBuild = new(new Color(208, 196, 188), new Color(255, 164, 164));

    internal static JournalIconStyle GetFavoriteStyle(bool active) => active
        ? new JournalIconStyle(new Color(255, 226, 82), new Color(255, 242, 142))
        : new JournalIconStyle(new Color(164, 176, 188), new Color(222, 230, 238));

    internal static Color GetInventoryGlow(bool active, bool hovered) =>
        active ? InventoryButtonActiveGlow * 0.22f : hovered ? InventoryButtonHoverGlow * 0.22f : Color.Transparent;

    internal static Color GetFilterIconColor(bool active, bool hovered) =>
        active ? SectionHeaderText : hovered ? Color.White : RootTitleText * 0.86f;

    internal static Color GetStageIconColor(bool highlighted) =>
        highlighted ? Color.White : new Color(235, 240, 245);

    public static JournalButtonStyle GetDefaultTextButtonStyle()
    {
        return new JournalButtonStyle(ButtonBackground, PanelBorder, RootTitleText);
    }

    public static JournalButtonStyle GetHeaderButtonStyle(bool danger)
    {
        return danger
            ? new JournalButtonStyle(new Color(52, 39, 44), new Color(98, 76, 84), new Color(234, 224, 228))
            : new JournalButtonStyle(PanelBackground, PanelBorder, PresetPanelText);
    }

    public static JournalButtonStyle GetTabButtonStyle(bool active)
    {
        // The existing vertical texture shades the obsidian faces. The frame and label show selection.
        return active
            ? new JournalButtonStyle(new Color(8, 7, 10), new Color(255, 224, 154), SectionHeaderText)
            : new JournalButtonStyle(new Color(7, 7, 9), new Color(194, 177, 152), new Color(202, 201, 205));
    }

    internal static JournalButtonStyle GetProfileButtonStyle(bool active)
    {
        return active
            ? new JournalButtonStyle(ButtonBackground, Color.Transparent, SectionHeaderText)
            : new JournalButtonStyle(PanelBackground, Color.Transparent, ContentDescriptionText);
    }

    public static JournalButtonStyle GetOverlayActionButtonStyle()
    {
        return new JournalButtonStyle(ButtonBackground, RootBorder, RootTitleText);
    }

    public static JournalButtonStyle GetStageButtonStyle(bool active)
    {
        return active
            ? new JournalButtonStyle(ButtonBackground, SectionHeaderText, RootTitleText)
            : new JournalButtonStyle(PanelBackground, PanelBorder, PresetPanelText);
    }

    internal static JournalButtonStyle GetButtonState(
        JournalButtonStyle style, bool hovered, bool preserveTransparentBorder = false)
    {
        if (!hovered)
        {
            return style;
        }

        return new JournalButtonStyle(
            GetButtonFace(style.Background, hovered),
            preserveTransparentBorder && style.Border == Color.Transparent
                ? Color.Transparent
                : Color.Lerp(style.Border, Color.White, 0.28f),
            Color.Lerp(style.Text, Color.White, 0.18f));
    }

    private static Color GetButtonFace(Color background, bool hovered) =>
        hovered ? Color.Lerp(background, Color.White, 0.14f) : background;

    internal static JournalPanelStyle GetNavigationStyle(JournalButtonStyle style, bool hovered, bool profile)
    {
        if (!profile)
        {
            return hovered
                ? new JournalPanelStyle(Color.Lerp(style.Background, Color.White, 0.045f), Color.Lerp(style.Border, Color.White, 0.28f))
                : new JournalPanelStyle(style.Background, style.Border);
        }

        var frame = hovered ? SlotFrameTint : SlotFrameTint * 0.92f;
        return new JournalPanelStyle(GetButtonFace(style.Background, hovered), frame);
    }

    private static JournalPanelStyle GetStageControlStyle(JournalButtonStyle style, bool hovered) => hovered
        ? new JournalPanelStyle(
            Color.Lerp(style.Background, Color.White, 0.10f),
            Color.Lerp(style.Border, Color.White, 0.22f))
        : new JournalPanelStyle(style.Background, style.Border);

    internal static (Color Face, Color Frame, Color Shadow, Color SelectedFace) GetStageFrameStyle(
        JournalButtonStyle style, bool active, bool hovered, bool interactable)
    {
        var panel = interactable
            ? GetStageControlStyle(style, hovered)
            : new JournalPanelStyle(
                Color.Lerp(style.Background, RootBackground, 0.48f),
                Color.Lerp(style.Border, RootBackground, 0.62f));
        var frame = Color.Lerp(SlotFrameTint, panel.Border, active ? 0.36f : 0.12f);
        return (
            active ? Color.Lerp(panel.Background, Color.White, 0.22f) : panel.Background,
            interactable ? frame : frame * 0.58f,
            ItemSlotOuterShadow * (active ? 0.70f : 0.84f),
            Color.Lerp(panel.Background, RootTitleText, 0.22f));
    }

    internal static JournalPanelStyle GetProgressionToggleStyle(JournalButtonStyle style, bool enabled, bool hovered)
    {
        var panel = GetStageControlStyle(style, hovered);
        return new JournalPanelStyle(
            enabled ? Color.Lerp(panel.Background, panel.Border, 0.20f) : panel.Background,
            Color.Lerp(SlotFrameTint, panel.Border, enabled ? 0.44f : 0.18f));
    }

    internal static Color GetProgressionCheckColor(bool hovered) => hovered ? Color.White : Color.White * 0.92f;

    internal static JournalPanelStyle GetBuildModePanelStyle(bool hovered) => hovered
        ? new JournalPanelStyle(
            Color.Lerp(PanelBackground, Color.White, 0.08f),
            Color.Lerp(PanelBorder, Color.White, 0.18f))
        : new JournalPanelStyle(PanelBackground, PanelBorder);

    internal static Color GetBuildModeIconColor(bool active, bool hovered)
    {
        if (!active)
        {
            return RootTitleText * 0.26f;
        }

        return hovered ? Color.Lerp(Color.White, SectionHeaderText, 0.18f) : Color.White;
    }

    internal static JournalButtonStyle GetClassButtonStyle(JournalClassPalette palette, bool selected, bool hovered)
    {
        var emphasis = selected ? 1f : hovered ? 0.52f : 0f;
        return new JournalButtonStyle(
            Color.Lerp(palette.Background, palette.Accent * 0.2f, emphasis),
            Color.Lerp(palette.Border, palette.Accent, selected ? 0.9f : hovered ? 0.55f : 0.18f),
            Color.Lerp(palette.Text * 0.88f, Color.White, selected ? 0.82f : hovered ? 0.35f : 0f));
    }

    internal static (Color Face, Color Frame, Color Shadow, Color TitleShade) GetClassCardStyle(
        JournalClassPalette palette, bool selected, bool hovered)
    {
        var accent = selected
            ? Color.Lerp(palette.Accent, Color.White, 0.12f)
            : hovered
                ? Color.Lerp(palette.Border, palette.Accent, 0.62f)
                : palette.Border;
        var background = selected
            ? Color.Lerp(palette.Background, palette.Accent, 0.10f)
            : hovered
                ? Color.Lerp(palette.Background, palette.Accent, 0.05f)
                : palette.Background;

        return (
            Color.Lerp(background, Color.White, selected ? 0.10f : 0.04f),
            Color.Lerp(PanelFrameTint, accent, selected ? 0.22f : 0.38f),
            ItemSlotOuterShadow * (selected ? 0.72f : 0.9f),
            Color.Lerp(palette.Background, Color.Black, selected ? 0.18f : 0.26f) * 0.88f);
    }
}

internal readonly record struct JournalIconStyle(Color Normal, Color Hover);
