using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using ReLogic.Content;
using Terraria;
using Terraria.GameContent;
using Terraria.ModLoader;

namespace ProgressionJournal.UI.Controls;

public sealed class JournalBuildFilterIconButton : JournalHoverPanel
{
    private bool _active;
    private string? _hoverText;
    private Asset<Texture2D>? _iconAsset;
    private Texture2D? _iconTexture;
    private int _itemIconId;
    private Rectangle? _iconSourceRectangle;
    private bool _useOptionTileStyle;

    public JournalBuildFilterIconButton(Action onClick)
    {
        SetPadding(0f);
        OnLeftClick += (_, _) => onClick();
    }

    internal JournalBuildFilterIconButton(Action onClick, Asset<Texture2D> icon, Rectangle? sourceRectangle = null)
        : this(onClick)
    {
        _iconAsset = icon;
        _iconSourceRectangle = sourceRectangle;
    }

    public void SetActive(bool active)
    {
        _active = active;
    }

    public void UseOptionTileStyle()
    {
        _useOptionTileStyle = true;
    }

    public void SetHoverText(string hoverText)
    {
        _hoverText = hoverText;
    }

    public void SetIconTexture(Texture2D? iconTexture, Rectangle? sourceRectangle = null)
    {
        _iconAsset = null;
        _iconTexture = iconTexture;
        _iconSourceRectangle = sourceRectangle;
        _itemIconId = 0;
    }

    public void SetIconAsset(string? iconTexturePath, Rectangle? sourceRectangle = null)
    {
        if (string.IsNullOrWhiteSpace(iconTexturePath))
        {
            SetIconTexture(null);
            return;
        }

        try
        {
            SetIconTexture(null, sourceRectangle);
            _iconAsset = iconTexturePath.StartsWith("ProgressionJournal/", StringComparison.Ordinal)
                ? ModContent.Request<Texture2D>(iconTexturePath)
                : Main.Assets.Request<Texture2D>(iconTexturePath);
        }
        catch (Exception exception)
        {
            ProgressionJournal.Instance?.Logger.Debug(
                $"Could not load build filter icon '{iconTexturePath}'.", exception);
        }
    }

    public void SetItemIcon(int itemIconId)
    {
        if (itemIconId <= 0 || itemIconId >= TextureAssets.Item.Length)
        {
            _itemIconId = 0;
            return;
        }

        Main.instance.LoadItem(itemIconId);
        SetIconTexture(null);
        _itemIconId = itemIconId;
    }

    protected override void DrawSelf(SpriteBatch spriteBatch)
    {
        var bounds = GetDimensions().ToRectangle();
        if (_useOptionTileStyle)
        {
            var panel = _active ? JournalUiTextures.Build.Selected
                : IsMouseHovering ? JournalUiTextures.Build.Hover
                : JournalUiTextures.Build.Normal;
            spriteBatch.Draw(panel.Value, bounds, Color.White);
        }

        var icon = _itemIconId > 0 ? TextureAssets.Item[_itemIconId].Value : _iconAsset?.Value ?? _iconTexture;
        if (icon is not null)
        {
            var color = _useOptionTileStyle ? Color.White : JournalUiTheme.GetFilterIconColor(_active, IsMouseHovering);
            var width = _iconSourceRectangle?.Width ?? icon.Width;
            var height = _iconSourceRectangle?.Height ?? icon.Height;
            var size = Math.Min(bounds.Width, bounds.Height) * JournalUiMetrics.FilterIconScale;
            var scale = size / Math.Max(width, height);
            var center = bounds.Center.ToVector2();
            var origin = new Vector2(width * 0.5f, height * 0.5f);
            spriteBatch.Draw(icon, center, _iconSourceRectangle, color, 0f, origin, scale, SpriteEffects.None, 0f);
        }

        if (IsMouseHovering && !string.IsNullOrWhiteSpace(_hoverText))
        {
            Main.hoverItemName = _hoverText;
        }
    }
}
