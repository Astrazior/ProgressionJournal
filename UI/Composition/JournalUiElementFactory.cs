using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using ReLogic.Content;
using Terraria;
using Terraria.GameContent.UI.Elements;
using Terraria.ModLoader;

namespace ProgressionJournal.UI.Composition;

public static class JournalUiElementFactory
{
    public static UIPanel CreatePanel(bool preservePalette = false)
    {
        var panel = new JournalVolumetricPanel
        {
            PreservePalette = preservePalette
        };
        panel.SetPadding(0f);
        panel.BackgroundColor = JournalUiTheme.PanelBackground;
        panel.BorderColor = JournalUiTheme.PanelBorder;
        return panel;
    }

    public static JournalTextButton CreateTextButton(string text, float width, float height, Action onClick, float textScale = JournalUiMetrics.TextButtonScale)
    {
        var button = new JournalTextButton(text, textScale, onClick);
        button.Width.Set(width, 0f);
        button.Height.Set(height, 0f);
        return button;
    }

    public static JournalIconButton CreateIconButton(string texturePath, float width, float height, Action onClick, float iconScale = 1f, float iconRotation = 0f)
    {
        var texture = texturePath.StartsWith("ProgressionJournal/", StringComparison.Ordinal)
            ? ModContent.Request<Texture2D>(texturePath)
            : Main.Assets.Request<Texture2D>(texturePath);
        var button = new JournalIconButton(texture, iconScale, onClick, iconRotation);
        if (string.Equals(texturePath, JournalUiTextures.Close, StringComparison.Ordinal))
        {
            button.EnableCloseStyle();
        }
        else if (string.Equals(texturePath, JournalUiTextures.Back, StringComparison.Ordinal))
        {
            button.EnableFlatGlyphStyle(JournalUiTheme.BackIconHover);
        }

        button.Width.Set(width, 0f);
        button.Height.Set(height, 0f);
        return button;
    }

    public static JournalIconButton CreateIconButton(Asset<Texture2D> texture, float width, float height, Action onClick, float iconScale = 1f, float iconRotation = 0f)
    {
        var button = new JournalIconButton(texture, iconScale, onClick, iconRotation);
        button.Width.Set(width, 0f);
        button.Height.Set(height, 0f);
        return button;
    }

    public static JournalIconTextButton CreateIconTextButton(
        Asset<Texture2D> texture,
        string text,
        float width,
        float height,
        Action onClick,
        float textScale = JournalUiMetrics.IconTextButtonScale,
        Rectangle? sourceRectangle = null)
    {
        var button = new JournalIconTextButton(texture, text, textScale, onClick, sourceRectangle);
        button.Width.Set(width, 0f);
        button.Height.Set(height, 0f);
        return button;
    }

    public static JournalStageButton CreateStageButton(Action onClick)
    {
        var button = new JournalStageButton(onClick);
        button.Height.Set(JournalUiMetrics.StageButtonDefaultHeight, 0f);
        return button;
    }

    public static UIText CreateSectionHeader(string text)
    {
        var header = new UIText(text, JournalUiMetrics.SectionHeaderScale, true);
        header.Height.Set(22f, 0f);
        header.VAlign = 0.5f;
        header.TextColor = JournalUiTheme.SectionHeaderText;
        return header;
    }
}
