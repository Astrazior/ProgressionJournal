using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Terraria;
using Terraria.GameContent;
using Terraria.UI;
using static ProgressionJournal.UI.Visuals.Styles.JournalUiMetrics.RecommendationHeader;

namespace ProgressionJournal.UI.Visuals.Elements;

public sealed class JournalRecommendationHeader(
    string title,
    Color accentColor,
    string? hoverText = null) : UIElement
{
    protected override void DrawSelf(SpriteBatch spriteBatch)
    {
        base.DrawSelf(spriteBatch);

        var dimensions = GetInnerDimensions();
        var font = FontAssets.MouseText.Value;
        var titleSize = font.MeasureString(title) * TitleScale;
        var centerX = dimensions.X + dimensions.Width * 0.5f;
        var reservedHelpWidth = string.IsNullOrWhiteSpace(hoverText) ? 0 : 36;
        var maxPlaqueWidth = Math.Max(1, (int)dimensions.Width - reservedHelpWidth);
        var plaqueWidth = Math.Min(
            maxPlaqueWidth,
            Math.Max(PlaqueMinWidth, (int)MathF.Ceiling(titleSize.X) + PlaqueHorizontalPadding * 2));
        var plaqueRectangle = new Rectangle(
            (int)(centerX - plaqueWidth * 0.5f),
            (int)dimensions.Y,
            plaqueWidth,
            Math.Max(1, (int)dimensions.Height - 3));

        JournalItemSlotRenderer.DrawBackground(
            spriteBatch,
            plaqueRectangle,
            accentColor,
            emphasizeOuterAccent: true);

        var textX = plaqueRectangle.Center.X - titleSize.X * 0.5f;
        var textY = plaqueRectangle.Center.Y - titleSize.Y * 0.5f + 5f;

        Utils.DrawBorderStringFourWay(
            spriteBatch,
            font,
            title,
            textX,
            textY,
            JournalUiTheme.RootTitleText,
            JournalUiTheme.HeaderOutline,
            Vector2.Zero,
            TitleScale);

        if (string.IsNullOrWhiteSpace(hoverText))
        {
            return;
        }

        const string helpText = "?";
        var helpSize = font.MeasureString(helpText) * HelpScale;
        var helpX = dimensions.X + dimensions.Width - helpSize.X - HelpRightPadding;
        var helpY = dimensions.Y + (dimensions.Height - helpSize.Y) * 0.5f;
        var helpBounds = new Rectangle(
            (int)helpX - 3,
            (int)helpY - 2,
            (int)helpSize.X + 6,
            (int)helpSize.Y + 4);
        var hovered = helpBounds.Contains(Main.MouseScreen.ToPoint());

        Utils.DrawBorderStringFourWay(
            spriteBatch,
            font,
            helpText,
            helpX,
            helpY,
            JournalUiTheme.GetHelpMarkerColor(hovered, dimmed: true),
            JournalUiTheme.HeaderOutline,
            Vector2.Zero,
            HelpScale);

        if (hovered)
        {
            JournalTooltip.Request(hoverText);
        }
    }
}
