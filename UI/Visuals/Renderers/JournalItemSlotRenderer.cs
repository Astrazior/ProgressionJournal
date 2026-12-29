using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Terraria;
using Terraria.GameContent;
using Terraria.ModLoader;
using Terraria.UI;
using static ProgressionJournal.UI.Visuals.Styles.JournalUiMetrics.ItemSlot;

namespace ProgressionJournal.UI.Visuals.Renderers;

public enum JournalSlotMarkerPlacement
{
    TopRight,
    TopLeft,
    BottomRight,
    BottomLeft,
    LeftRail,
    BottomRail
}

public readonly record struct JournalSlotMarker(
    string Text,
    Color Color,
    JournalSlotMarkerPlacement Placement = JournalSlotMarkerPlacement.TopRight,
    bool DrawText = true);

public static class JournalItemSlotRenderer
{
    public static void Draw(
        SpriteBatch spriteBatch,
        Item item,
        Rectangle rectangle,
        Color accent,
        bool hovered = false,
        bool disabled = false,
        float scale = 1f,
        bool emphasizeOuterAccent = false,
        JournalSlotMarker? marker = null,
        float accentStrength = JournalUiTheme.ItemSlotAccentStrength)
    {
        DrawBackground(spriteBatch, rectangle, accent, hovered, disabled, emphasizeOuterAccent, accentStrength);

        if (!item.IsAir)
        {
            var itemStyle = JournalUiTheme.GetSlotItemStyle(disabled);

            ItemSlot.DrawItemIcon(
                item,
                ItemSlot.Context.TrashItem,
                spriteBatch,
                rectangle.Center.ToVector2(),
                scale,
                ItemSizeLimit,
                itemStyle.Icon);

            if (item.stack > 1)
            {
                Utils.DrawBorderStringFourWay(
                    spriteBatch,
                    FontAssets.ItemStack.Value,
                    item.stack.ToString(),
                    rectangle.X + 10f,
                    rectangle.Y + 26f,
                    itemStyle.Icon,
                    itemStyle.Outline,
                    Vector2.Zero,
                    JournalUiMetrics.ItemStackScale);
            }
        }

        if (marker.HasValue)
        {
            DrawMarker(spriteBatch, rectangle, marker.Value, disabled);
        }
    }

    public static void DrawBackground(
        SpriteBatch spriteBatch,
        Rectangle rectangle,
        Color accent,
        bool hovered = false,
        bool disabled = false,
        bool emphasizeOuterAccent = false,
        float accentStrength = JournalUiTheme.ItemSlotAccentStrength)
    {
        var texture = ModContent.Request<Texture2D>(JournalUiTextures.ItemSlot).Value;
        var tint = JournalUiTheme.GetSlotTint(accent, hovered, disabled, emphasizeOuterAccent, accentStrength);
        JournalNineSliceRenderer.Draw(
            spriteBatch,
            texture,
            rectangle,
            SourceCornerSize,
            DestinationCornerSize,
            tint);
    }

    private static void DrawMarker(
        SpriteBatch spriteBatch,
        Rectangle slot,
        JournalSlotMarker marker,
        bool disabled)
    {
        if (marker.Placement == JournalSlotMarkerPlacement.LeftRail)
        {
            var style = JournalUiTheme.GetMarkerRailStyle(marker.Color, disabled);
            var rail = new Rectangle(slot.X + 3, slot.Y + 8, 3, slot.Height - 16);
            DrawChamferedRectangle(spriteBatch, rail, 1, style.Background);
            spriteBatch.Draw(TextureAssets.MagicPixel.Value, new Rectangle(rail.X, rail.Y + 1, 1, rail.Height - 2), style.Highlight);
            return;
        }

        if (marker.Placement == JournalSlotMarkerPlacement.BottomRail)
        {
            var style = JournalUiTheme.GetMarkerRailStyle(marker.Color, disabled);
            var rail = new Rectangle(slot.X + 8, slot.Bottom - 5, slot.Width - 16, 3);
            DrawChamferedRectangle(spriteBatch, rail, 1, style.Background);
            spriteBatch.Draw(TextureAssets.MagicPixel.Value, new Rectangle(rail.X + 1, rail.Y, rail.Width - 2, 1), style.Highlight);
            return;
        }

        var text = marker.Text;
        var drawText = marker.DrawText && !string.IsNullOrWhiteSpace(text);

        var font = FontAssets.ItemStack.Value;
        var textScale = text.Length <= 1 ? JournalUiMetrics.ShortMarkerScale : JournalUiMetrics.LongMarkerScale;
        var textSize = drawText ? font.MeasureString(text) * textScale : Vector2.Zero;

        var badgeWidth = drawText
            ? Math.Max(13, (int)Math.Ceiling(textSize.X) + 8)
            : 10;

        badgeWidth = Math.Min(badgeWidth, Math.Max(10, slot.Width - 8));

        var badge = marker.Placement switch
        {
            JournalSlotMarkerPlacement.TopLeft => new Rectangle(slot.X + 3, slot.Y + 3, badgeWidth, BadgeHeight),
            JournalSlotMarkerPlacement.BottomRight => new Rectangle(slot.Right - badgeWidth - 3, slot.Bottom - BadgeHeight - 3, badgeWidth, BadgeHeight),
            JournalSlotMarkerPlacement.BottomLeft => new Rectangle(slot.X + 3, slot.Bottom - BadgeHeight - 3, badgeWidth, BadgeHeight),
            _ => new Rectangle(slot.Right - badgeWidth - 3, slot.Y + 3, badgeWidth, BadgeHeight)
        };

        var colors = JournalUiTheme.GetMarkerBadgeStyle(marker.Color, disabled);
        if (JournalUiTheme.DrawDropShadows)
        {
            var shadow = badge;
            shadow.Offset(1, 1);
            DrawChamferedRectangle(spriteBatch, shadow, 2, colors.Shadow);
        }

        DrawChamferedRectangle(spriteBatch, badge, 2, colors.Background);
        DrawBevel(spriteBatch, badge, 2, colors.Top, colors.Bottom);

        var inner = badge;
        inner.Inflate(-2, -2);

        if (inner is { Width: > 0, Height: > 0 })
        {
            DrawChamferedRectangle(spriteBatch, inner, 1, colors.Fill);
        }

        if (!drawText)
        {
            return;
        }

        var textPosition = new Vector2(
            badge.Center.X - textSize.X / 2f,
            badge.Center.Y - textSize.Y / 2f - 1f);

        Utils.DrawBorderStringFourWay(
            spriteBatch,
            font,
            text,
            textPosition.X,
            textPosition.Y,
            colors.Text,
            colors.Outline,
            Vector2.Zero,
            textScale);
    }

    private static void DrawBevel(
        SpriteBatch spriteBatch,
        Rectangle rectangle,
        int cornerCut,
        Color topLeft,
        Color bottomRight)
    {
        var pixel = TextureAssets.MagicPixel.Value;

        if (rectangle.Width <= 0 || rectangle.Height <= 0)
        {
            return;
        }

        cornerCut = Math.Min(cornerCut, Math.Min(rectangle.Width, rectangle.Height) / 2);

        if (rectangle.Width <= cornerCut * 2 || rectangle.Height <= cornerCut * 2)
        {
            return;
        }

        spriteBatch.Draw(pixel, new Rectangle(rectangle.X + cornerCut, rectangle.Y, rectangle.Width - cornerCut * 2, 1), topLeft);
        spriteBatch.Draw(pixel, new Rectangle(rectangle.X, rectangle.Y + cornerCut, 1, rectangle.Height - cornerCut * 2), topLeft);
        spriteBatch.Draw(pixel, new Rectangle(rectangle.X + cornerCut, rectangle.Bottom - 1, rectangle.Width - cornerCut * 2, 1), bottomRight);
        spriteBatch.Draw(pixel, new Rectangle(rectangle.Right - 1, rectangle.Y + cornerCut, 1, rectangle.Height - cornerCut * 2), bottomRight);

        for (var i = 0; i < cornerCut; i++)
        {
            spriteBatch.Draw(pixel, new Rectangle(rectangle.X + cornerCut - i - 1, rectangle.Y + i, 1, 1), topLeft);
            spriteBatch.Draw(pixel, new Rectangle(rectangle.X + i, rectangle.Y + cornerCut - i - 1, 1, 1), topLeft);

            spriteBatch.Draw(pixel, new Rectangle(rectangle.Right - cornerCut + i, rectangle.Y + i, 1, 1), topLeft * JournalUiTheme.MarkerCornerOpacity);
            spriteBatch.Draw(pixel, new Rectangle(rectangle.Right - i - 1, rectangle.Y + cornerCut - i - 1, 1, 1), bottomRight);

            spriteBatch.Draw(pixel, new Rectangle(rectangle.X + i, rectangle.Bottom - cornerCut + i, 1, 1), bottomRight);
            spriteBatch.Draw(pixel, new Rectangle(rectangle.X + cornerCut - i - 1, rectangle.Bottom - i - 1, 1, 1), bottomRight * JournalUiTheme.MarkerCornerOpacity);

            spriteBatch.Draw(pixel, new Rectangle(rectangle.Right - cornerCut + i, rectangle.Bottom - i - 1, 1, 1), bottomRight);
            spriteBatch.Draw(pixel, new Rectangle(rectangle.Right - i - 1, rectangle.Bottom - cornerCut + i, 1, 1), bottomRight);
        }
    }

    private static void DrawChamferedRectangle(
        SpriteBatch spriteBatch,
        Rectangle rectangle,
        int cornerCut,
        Color color)
    {
        var pixel = TextureAssets.MagicPixel.Value;

        if (rectangle.Width <= 0 || rectangle.Height <= 0)
        {
            return;
        }

        cornerCut = Math.Min(cornerCut, Math.Min(rectangle.Width, rectangle.Height) / 2);

        if (cornerCut <= 0)
        {
            spriteBatch.Draw(pixel, rectangle, color);
            return;
        }

        spriteBatch.Draw(
            pixel,
            new Rectangle(rectangle.X, rectangle.Y + cornerCut, rectangle.Width, rectangle.Height - cornerCut * 2),
            color);

        for (var row = 0; row < cornerCut; row++)
        {
            var inset = cornerCut - row;
            var width = rectangle.Width - inset * 2;

            if (width <= 0)
            {
                continue;
            }

            spriteBatch.Draw(pixel, new Rectangle(rectangle.X + inset, rectangle.Y + row, width, 1), color);
            spriteBatch.Draw(pixel, new Rectangle(rectangle.X + inset, rectangle.Bottom - row - 1, width, 1), color);
        }
    }
}
