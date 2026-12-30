using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using ReLogic.Content;
using Terraria;
using Terraria.GameContent;
using Terraria.ID;

namespace ProgressionJournal.UI.Controls;

public sealed class JournalBuildActionButton : JournalHoverPanel
{
    private readonly ButtonKind _kind;
    private readonly Asset<Texture2D>? _iconTexture;
    private JournalIconStyle _iconStyle;
    private string? _hoverText;

    private JournalBuildActionButton(
        ButtonKind kind,
        Action onClick,
        JournalIconStyle iconStyle)
    {
        _kind = kind;
        _iconStyle = iconStyle;

        SetPadding(0f);
        Width.Set(JournalUiMetrics.BuildActionSize, 0f);
        Height.Set(JournalUiMetrics.BuildActionSize, 0f);
        BackgroundColor = Color.Transparent;
        BorderColor = Color.Transparent;
        OnLeftClick += (_, _) => onClick();

        _iconTexture = kind switch
        {
            ButtonKind.Favorite => Main.Assets.Request<Texture2D>(JournalUiTextures.BestiaryStar),
            ButtonKind.Export => Main.Assets.Request<Texture2D>(JournalUiTextures.ExportIcon),
            _ => _iconTexture
        };
    }

    public static JournalBuildActionButton CreateFavorite(bool active, Action onClick)
    {
        return new JournalBuildActionButton(ButtonKind.Favorite, onClick, JournalUiTheme.GetFavoriteStyle(active));
    }

    internal void SetFavoriteActive(bool active)
    {
        _iconStyle = JournalUiTheme.GetFavoriteStyle(active);
    }

    public static JournalBuildActionButton CreateTrash(Action onClick)
    {
        return new JournalBuildActionButton(ButtonKind.Trash, onClick, JournalUiTheme.DeleteBuild);
    }

    public static JournalBuildActionButton CreateEdit(Action onClick)
    {
        return new JournalBuildActionButton(ButtonKind.Edit, onClick, JournalUiTheme.BuildAction);
    }

    public static JournalBuildActionButton CreateExport(Action onClick)
    {
        return new JournalBuildActionButton(ButtonKind.Export, onClick, JournalUiTheme.BuildAction);
    }

    public void SetHoverText(string hoverText)
    {
        _hoverText = hoverText;
    }

    protected override void DrawSelf(SpriteBatch spriteBatch)
    {
        DrawIcon(spriteBatch);

        if (IsMouseHovering && !string.IsNullOrWhiteSpace(_hoverText))
        {
            Main.hoverItemName = _hoverText;
        }
    }

    private void DrawIcon(SpriteBatch spriteBatch)
    {
        var dimensions = GetDimensions().ToRectangle();
        var texture = GetIconTexture();
        var availableSize = MathF.Max(1f, MathF.Min(dimensions.Width, dimensions.Height) - JournalUiMetrics.ButtonIconPadding * 2f);
        var scale = MathF.Min(availableSize / texture.Width, availableSize / texture.Height);
        if (IsMouseHovering)
        {
            scale *= JournalUiMetrics.BuildActionHoverScale;
        }

        spriteBatch.Draw(
            texture,
            dimensions.Center.ToVector2(),
            null,
            IsMouseHovering ? _iconStyle.Hover : _iconStyle.Normal,
            0f,
            texture.Size() * 0.5f,
            scale,
            SpriteEffects.None,
            0f);
    }

    private Texture2D GetIconTexture()
    {
        if (_kind == ButtonKind.Trash)
        {
            return TextureAssets.Trash.Value;
        }

        if (_kind != ButtonKind.Edit)
        {
            return _iconTexture!.Value;
        }

        Main.instance.LoadItem(ItemID.Wrench);
        return TextureAssets.Item[ItemID.Wrench].Value;
    }

    private enum ButtonKind
    {
        Favorite,
        Edit,
        Export,
        Trash
    }
}
