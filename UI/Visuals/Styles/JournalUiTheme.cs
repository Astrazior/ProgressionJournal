using System.Globalization;
using Microsoft.Xna.Framework;

namespace ProgressionJournal.UI.Visuals.Styles;

public static partial class JournalUiTheme
{
    // Switch between InlineRule, AccentTag, and SideRail to compare category treatments in-game.
    public const JournalCategoryHeaderStyle CategoryHeaderStyle = JournalCategoryHeaderStyle.InlineRule;
    internal static bool DrawDropShadows => true;
    internal const float OuterShadowStrength = 0.5f;

    // Graphite base colors for the window and panel gradients.
    public static readonly Color RootBackground = new(31, 36, 45);
    public static readonly Color PanelBackground = new(36, 42, 52);
    internal static readonly Color ButtonBackground = new(49, 71, 93); // #31475D

    public static readonly Color RootBorder = new(159, 162, 169);
    public static readonly Color PanelBorder = new(133, 139, 147);
    public static readonly Color RootTitleText = new(241, 240, 237);
    public static readonly Color ContentDescriptionText = new(206, 207, 211);
    public static readonly Color SectionHeaderText = new(255, 222, 151);
    public static readonly Color WarningAccent = new(247, 213, 15);
    public static readonly Color WarningBackground = new(96, 83, 6);
    public static readonly Color PresetPanelBackground = PanelBackground;
    public static readonly Color PresetPanelBorder = PanelBorder;
    public static readonly Color PresetPanelText = new(225, 226, 229);

    // These textures already contain blue shading. Compensate for it before adding an accent.
    internal static readonly Color PanelFrameTint = new(255, 244, 198);
    internal static readonly Color SlotFrameTint = new(255, 212, 166);

    private static readonly Color SageAccent = new(143, 191, 153);
    private static readonly Color AmberAccent = new(218, 177, 115);
    private static readonly Color LilacAccent = new(187, 156, 207);
    private static readonly Color GoldAccent = new(230, 200, 126);
    private static readonly Color TealAccent = new(140, 186, 192);

    internal static readonly Color BuildSuccess = Color.LightGreen;
    internal static readonly Color BuildError = Color.OrangeRed;
    internal const string BuildChatPrefixHex = "8FCFFF";
    internal static readonly Color BuildChatMessage = new(144, 213, 255);
    internal static readonly Color BuildChatLink = new(255, 231, 132);
    internal static readonly Color BuildChatOutline = Color.Black * 0.72f;

    internal static readonly Color ExportBackground = new(17, 24, 43);
    internal static readonly Color ExportTitle = Color.LightBlue;
    internal static readonly Color ExportStatus = Color.White;
    internal static readonly Color ExportTrack = new(49, 63, 89);
    internal static readonly Color ExportProgress = Color.LightSkyBlue;

    public static float RootBackgroundOpacity => 0.98f;

    public static JournalPanelStyle GetRecommendationBlockStyle(RecommendationTier tier) => tier switch
    {
        RecommendationTier.Recommended => new JournalPanelStyle(new Color(22, 56, 33), new Color(90, 196, 116)),
        RecommendationTier.Additional => new JournalPanelStyle(new Color(44, 54, 26), new Color(190, 178, 94)),
        RecommendationTier.NotRecommended => new JournalPanelStyle(new Color(64, 34, 48), new Color(205, 116, 160)),
        RecommendationTier.Useless => new JournalPanelStyle(new Color(76, 22, 22), new Color(228, 72, 72)),
        RecommendationTier.FromGuide => new JournalPanelStyle(PanelBackground, new Color(161, 179, 191)),
        _ => new JournalPanelStyle(PanelBackground, PanelBorder)
    };

    public static JournalPanelStyle GetWikiRecommendationBlockStyle()
    {
        return new JournalPanelStyle(
            WarningBackground,
            WarningAccent);
    }

    public static JournalCategoryStyle GetCategoryStyle(JournalItemCategory category)
    {
        var accent = category switch
        {
            JournalItemCategory.Weapon => AmberAccent,
            JournalItemCategory.ClassSpecific => TealAccent,
            JournalItemCategory.Armor => new Color(166, 183, 199),
            JournalItemCategory.Accessory => LilacAccent,
            JournalItemCategory.Buff => SageAccent,
            JournalItemCategory.Ammunition => GoldAccent,
            JournalItemCategory.Support => new Color(150, 194, 183),
            _ => PanelBorder
        };
        return new JournalCategoryStyle(accent, GetAccentTitleColor(accent));
    }

    public static JournalClassPalette GetClassPalette(CombatClass combatClass) => combatClass switch
    {
        CombatClass.Melee => new JournalClassPalette(
            new Color(44, 29, 24),
            new Color(124, 92, 72),
            new Color(231, 121, 62),
            new Color(247, 226, 207)),
        CombatClass.Ranged => new JournalClassPalette(
            new Color(25, 43, 37),
            new Color(80, 132, 116),
            new Color(115, 216, 171),
            new Color(222, 245, 236)),
        CombatClass.Magic => new JournalClassPalette(
            new Color(31, 31, 58),
            new Color(92, 96, 168),
            new Color(156, 139, 255),
            new Color(231, 227, 255)),
        CombatClass.Summoner => new JournalClassPalette(
            new Color(35, 44, 53),
            new Color(84, 121, 172),
            new Color(128, 204, 255),
            new Color(224, 241, 255)),
        _ => new JournalClassPalette(
            PanelBackground,
            PanelBorder,
            RootBorder,
            RootTitleText)
    };

    private static JournalClassPalette GetCustomClassPalette()
    {
        return new JournalClassPalette(
            PanelBackground,
            PanelBorder,
            new Color(184, 196, 210),
            new Color(232, 236, 242));
    }

    public static JournalClassPalette GetClassPalette(JournalProfileClassDocument classDefinition)
    {
        if (JournalClassIds.TryToLegacy(classDefinition.Id, out var combatClass))
        {
            return GetClassPalette(combatClass);
        }

        return TryParseHexColor(classDefinition.AccentColor, out var accent)
            ? CreateCustomClassPalette(accent)
            : GetCustomClassPalette();
    }

    private static JournalClassPalette CreateCustomClassPalette(Color accent)
    {
        return new JournalClassPalette(
            Color.Lerp(RootBackground, accent, 0.15f),
            Color.Lerp(PanelBorder, accent, 0.58f),
            accent,
            Color.Lerp(Color.White, accent, 0.14f));
    }

    private static bool TryParseHexColor(string value, out Color color)
    {
        var hex = value.Trim().TrimStart('#');
        if (hex.Length == 6
            && uint.TryParse(hex, NumberStyles.HexNumber, CultureInfo.InvariantCulture, out var rgb))
        {
            color = new Color(
                (byte)(rgb >> 16),
                (byte)(rgb >> 8),
                (byte)rgb);
            return true;
        }

        color = default;
        return false;
    }
}

public readonly record struct JournalButtonStyle(Color Background, Color Border, Color Text);

public readonly record struct JournalPanelStyle(Color Background, Color Border);

public readonly record struct JournalCategoryStyle(Color Border, Color Text);

public readonly record struct JournalClassPalette(Color Background, Color Border, Color Accent, Color Text);

