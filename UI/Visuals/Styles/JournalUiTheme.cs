using System.Globalization;
using Microsoft.Xna.Framework;

namespace ProgressionJournal.UI.Visuals.Styles;

public static partial class JournalUiTheme
{
    // Switch between InlineRule, AccentTag, and SideRail to compare category treatments in-game.
    public const JournalCategoryHeaderStyle CategoryHeaderStyle = JournalCategoryHeaderStyle.InlineRule;

    public static readonly Color RootBackground = new(12, 20, 30);
    public static readonly Color RootBorder = new(78, 101, 124);
    public static readonly Color PanelBackground = new(21, 33, 45);
    public static readonly Color PanelBorder = new(88, 115, 142);
    public static readonly Color RootTitleText = new(236, 240, 245);
    public static readonly Color ContentDescriptionText = new(198, 214, 229);
    public static readonly Color SectionHeaderText = new(248, 204, 15);
    public static readonly Color WarningAccent = new(247, 213, 15);
    public static readonly Color WarningBackground = new(96, 83, 6);
    public static readonly Color PresetPanelBackground = new(24, 43, 58);
    public static readonly Color PresetPanelBorder = new(104, 138, 168);
    public static readonly Color PresetPanelText = new(220, 228, 236);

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
        RecommendationTier.FromGuide => new JournalPanelStyle(new Color(28, 47, 66), new Color(102, 164, 214)),
        _ => new JournalPanelStyle(PanelBackground, PanelBorder)
    };

    public static JournalPanelStyle GetWikiRecommendationBlockStyle()
    {
        return new JournalPanelStyle(
            WarningBackground,
            WarningAccent);
    }

    public static JournalCategoryStyle GetCategoryStyle(JournalItemCategory category) => category switch
    {
        JournalItemCategory.Weapon => new JournalCategoryStyle(new Color(196, 162, 88), RootTitleText),
        JournalItemCategory.ClassSpecific => new JournalCategoryStyle(new Color(104, 194, 196), RootTitleText),
        JournalItemCategory.Armor => new JournalCategoryStyle(new Color(134, 166, 214), RootTitleText),
        JournalItemCategory.Accessory => new JournalCategoryStyle(new Color(182, 136, 204), RootTitleText),
        JournalItemCategory.Buff => new JournalCategoryStyle(new Color(112, 204, 132), RootTitleText),
        JournalItemCategory.Ammunition => new JournalCategoryStyle(new Color(214, 176, 104), RootTitleText),
        JournalItemCategory.Support => new JournalCategoryStyle(new Color(104, 188, 210), RootTitleText),
        _ => new JournalCategoryStyle(new Color(120, 136, 152), RootTitleText)
    };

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
            new Color(24, 39, 62),
            new Color(84, 121, 172),
            new Color(128, 204, 255),
            new Color(224, 241, 255)),
        _ => new JournalClassPalette(
            new Color(26, 38, 52),
            PanelBorder,
            new Color(156, 196, 230),
            new Color(226, 233, 240))
    };

    private static JournalClassPalette GetCustomClassPalette()
    {
        return new JournalClassPalette(
            new Color(28, 36, 48),
            new Color(100, 120, 142),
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

