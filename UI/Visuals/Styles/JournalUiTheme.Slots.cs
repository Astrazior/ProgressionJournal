using Microsoft.Xna.Framework;

namespace ProgressionJournal.UI.Visuals.Styles;

public static partial class JournalUiTheme
{
    public static readonly Color EntryAlternativeMarker = new(192, 211, 222);
    public static readonly Color EventEntryOutline = new(228, 196, 84);
    public static readonly Color EventBadgeBackground = new(27, 33, 43, 230);
    public static readonly Color EventBadgeBorder = new(234, 214, 124);
    public static readonly Color ItemSlotOuterShadow = new(8, 8, 11);
    public static readonly Color ItemSlotOuterEdge = new(62, 78, 90);
    public static readonly Color ItemSlotInnerEdge = new(25, 32, 38);
    public static readonly Color ItemSlotWell = new(11, 17, 23);
    public static readonly Color ItemSlotWellHighlight = new(31, 40, 47);
    public static readonly Color ItemSlotDefaultAccent = new(134, 140, 150);
    public static readonly Color ItemSlotTopBevel = new(118, 145, 166);
    public static readonly Color ItemSlotBottomBevel = new(4, 7, 10);
    public static readonly Color ItemSlotInnerShadow = new(2, 5, 8);
    public static readonly Color ItemSlotCornerStud = new(126, 151, 172);
    public static readonly Color ItemSlotMarkerText = new(250, 254, 255);
    private static readonly Color ItemSlotBaseTint = new(224, 224, 224);

    internal const float ItemSlotAccentStrength = 0.08f;
    internal const float EntryAccentStrength = 0.30f;
    internal const float MarkerCornerOpacity = 0.70f;

    internal static Color GetSlotTint(Color accent, bool hovered, bool disabled, bool emphasizeOuterAccent, float strength)
    {
        var tintStrength = emphasizeOuterAccent ? 0.42f : MathHelper.Clamp(strength * 0.9f, 0.06f, 0.30f);
        var tint = Color.Lerp(ItemSlotBaseTint, accent, tintStrength);
        if (hovered)
        {
            tint = Color.Lerp(tint, Color.White, 0.22f);
        }

        return disabled ? tint * 0.55f : tint;
    }

    internal static (Color Icon, Color Outline) GetSlotItemStyle(bool disabled) =>
        disabled ? (Color.White * 0.42f, TextOutline * 0.42f) : (Color.White, TextOutline);

    internal static (Color Background, Color Highlight) GetMarkerRailStyle(Color accent, bool disabled)
    {
        var color = disabled ? accent * 0.45f : accent;
        return (Color.Lerp(color, Color.Black, 0.25f), Color.Lerp(color, Color.White, 0.25f));
    }

    internal static JournalBadgeStyle GetMarkerBadgeStyle(Color accent, bool disabled)
    {
        var color = disabled ? accent * 0.45f : accent;
        return new JournalBadgeStyle(
            ItemSlotOuterShadow * (disabled ? 0.16f : 0.26f),
            Color.Lerp(color, Color.Black, 0.22f),
            Color.Lerp(color, Color.White, 0.24f),
            Color.Lerp(color, Color.Black, 0.50f),
            color * (disabled ? 0.28f : 0.48f),
            Color.White * (disabled ? 0.60f : 1f),
            TextOutline * (disabled ? 0.48f : 0.95f));
    }
}

internal readonly record struct JournalBadgeStyle(
    Color Shadow, Color Background, Color Top, Color Bottom, Color Fill, Color Text, Color Outline);
