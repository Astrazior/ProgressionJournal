using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Terraria;
using Terraria.GameContent;
using Terraria.ID;
using Terraria.ModLoader;
using Terraria.ObjectData;
using Terraria.UI;

namespace ProgressionJournal.UI.Controls;

public enum JournalSourceTokenKind
{
    Item,
    Npc,
    Bestiary,
    Texture,
    Tile
}

public readonly record struct JournalSourceTokenData(
    JournalSourceTokenKind Kind,
    int Value,
    string HoverText,
    string? TexturePath = null);

public sealed class JournalSourceToken : UIElement
{
    private const string AchievementTexturePrefix = "achievement:";
    private static Vector2[] _bestiaryCenters = [];
    private readonly JournalSourceTokenData _data;

    public JournalSourceToken(JournalSourceTokenData data)
    {
        _data = data;
        var tokenSize = GetTokenSize(data);
        Width.Set(tokenSize, 0f);
        Height.Set(tokenSize, 0f);
    }

    public static float GetTokenSize(JournalSourceTokenData data)
    {
        return data.Kind switch
        {
            JournalSourceTokenKind.Npc => JournalUiMetrics.NpcTokenSize,
            JournalSourceTokenKind.Tile => JournalUiMetrics.TileTokenSize,
            _ => JournalUiMetrics.SourceTokenSize
        };
    }

    protected override void DrawSelf(SpriteBatch spriteBatch)
    {
        base.DrawSelf(spriteBatch);

        var bounds = GetDimensions().ToRectangle();
        DrawTokenFrame(spriteBatch, bounds);

        var inner = bounds;
        var innerPadding = _data.Kind switch
        {
            JournalSourceTokenKind.Npc => 8,
            _ => 7
        };
        inner.Inflate(-innerPadding, -innerPadding);
        if (inner.Width <= 0 || inner.Height <= 0)
        {
            return;
        }

        switch (_data.Kind)
        {
            case JournalSourceTokenKind.Item:
                DrawItem(spriteBatch, inner);
                break;
            case JournalSourceTokenKind.Npc:
                DrawNpc(spriteBatch, inner);
                break;
            case JournalSourceTokenKind.Bestiary:
                DrawBestiaryIcon(spriteBatch, inner);
                break;
            case JournalSourceTokenKind.Texture:
                DrawTextureIcon(spriteBatch, inner);
                break;
            case JournalSourceTokenKind.Tile:
                DrawTile(spriteBatch, inner);
                break;
            default:
                throw new InvalidOperationException($"Unsupported {nameof(JournalSourceTokenKind)} value: {_data.Kind}");
        }

        ShowHoverText();
    }

    private void ShowHoverText()
    {
        if (!IsMouseHovering || string.IsNullOrWhiteSpace(_data.HoverText))
        {
            return;
        }

        if (_data.Kind == JournalSourceTokenKind.Item && JournalItemUtilities.TryCreateItem(_data.Value, out var hoverItem))
        {
            JournalItemTooltip.Show(hoverItem, _data.HoverText);
            return;
        }

        JournalItemTooltip.ShowText(_data.HoverText);
    }

    private void DrawItem(SpriteBatch spriteBatch, Rectangle inner)
    {
        if (!JournalItemUtilities.TryCreateItem(_data.Value, out var item))
        {
            return;
        }

        Main.instance.LoadItem(item.type);

        var itemTexture = TextureAssets.Item[item.type].Value;
        var sourceRectangle = Main.itemAnimations[item.type]?.GetFrame(itemTexture) ?? itemTexture.Bounds;
        DrawTexture(spriteBatch, itemTexture, sourceRectangle, inner, anchorBottom: false);
    }

    private void DrawNpc(SpriteBatch spriteBatch, Rectangle inner)
    {
        if (_data.Value <= NPCID.None || _data.Value >= TextureAssets.Npc.Length)
        {
            return;
        }

        Main.instance.LoadNPC(_data.Value);
        var npcTexture = TextureAssets.Npc[_data.Value].Value;
        var frameCount = Math.Max(1, Main.npcFrameCount[_data.Value]);
        var frameHeight = npcTexture.Height / frameCount;
        var frameIndex = frameCount == 1 ? 0 : (int)(Main.GameUpdateCount / 10 % frameCount);
        var sourceRectangle = new Rectangle(0, frameIndex * frameHeight, npcTexture.Width, frameHeight);
        DrawTexture(spriteBatch, npcTexture, sourceRectangle, inner, anchorBottom: true);
    }

    internal static void PrepareBestiaryIcons()
    {
        _bestiaryCenters = [];
        try
        {
            var atlas = Main.Assets.Request<Texture2D>(
                JournalUiTextures.BestiaryFilter, ReLogic.Content.AssetRequestMode.ImmediateLoad).Value;
            if (atlas.Format != SurfaceFormat.Color)
            {
                return;
            }

            var pixels = new Color[atlas.Width * atlas.Height];
            atlas.GetData(pixels);
            var centers = new Vector2[JournalUiMetrics.BestiaryFilterIconColumns * JournalUiMetrics.BestiaryFilterIconRows];
            for (var frame = 0; frame < centers.Length; frame++)
            {
                centers[frame] = GetVisibleCenter(pixels, atlas.Width, GetBestiaryFilterSourceRectangle(atlas, frame));
            }

            _bestiaryCenters = centers;
        }
        catch (Exception exception)
        {
            ProgressionJournal.Instance?.Logger.Debug("Failed to measure bestiary icons for source tokens.", exception);
        }
    }

    private static Vector2 GetVisibleCenter(Color[] pixels, int width, Rectangle frame)
    {
        var left = frame.Right;
        var right = frame.Left;
        var top = frame.Bottom;
        var bottom = frame.Top;
        for (var y = frame.Top; y < frame.Bottom; y++)
        {
            for (var x = frame.Left; x < frame.Right; x++)
            {
                // The bestiary sheet includes a translucent shadow below and to the right.
                if (pixels[y * width + x].A < 128)
                {
                    continue;
                }

                left = Math.Min(left, x);
                right = Math.Max(right, x + 1);
                top = Math.Min(top, y);
                bottom = Math.Max(bottom, y + 1);
            }
        }

        return left >= right
            ? frame.Size() * 0.5f
            : new Vector2((left + right) * 0.5f - frame.X, (top + bottom) * 0.5f - frame.Y);
    }

    private void DrawBestiaryIcon(SpriteBatch spriteBatch, Rectangle inner)
    {
        var iconTexture = Main.Assets.Request<Texture2D>(JournalUiTextures.BestiaryFilter).Value;
        var sourceRectangle = GetBestiaryFilterSourceRectangle(iconTexture, _data.Value);
        var center = (uint)_data.Value < (uint)_bestiaryCenters.Length
            ? _bestiaryCenters[_data.Value]
            : sourceRectangle.Size() * 0.5f;
        DrawTexture(spriteBatch, iconTexture, sourceRectangle, inner, anchorBottom: false, center: center);
    }

    private void DrawTextureIcon(SpriteBatch spriteBatch, Rectangle inner)
    {
        if (string.IsNullOrWhiteSpace(_data.TexturePath))
        {
            return;
        }

        if (_data.TexturePath.StartsWith(AchievementTexturePrefix, StringComparison.Ordinal))
        {
            DrawAchievementIcon(spriteBatch, inner, _data.TexturePath[AchievementTexturePrefix.Length..]);
            return;
        }

        var iconTexture = Main.Assets.Request<Texture2D>(_data.TexturePath).Value;
        DrawTexture(spriteBatch, iconTexture, iconTexture.Bounds, inner, anchorBottom: false);
    }

    private void DrawTile(SpriteBatch spriteBatch, Rectangle inner)
    {
        if (_data.Value < 0 || _data.Value >= TextureAssets.Tile.Length)
        {
            return;
        }

        Main.instance.LoadTiles(_data.Value);
        var tileTexture = TextureAssets.Tile[_data.Value].Value;
        var tileData = TileObjectData.GetTileData(_data.Value, 0);
        if (tileData is null || tileData.Width <= 0 || tileData.Height <= 0)
        {
            DrawTexture(
                spriteBatch,
                tileTexture,
                new Rectangle(0, 0, Math.Min(tileTexture.Width, 16), Math.Min(tileTexture.Height, 16)),
                inner,
                anchorBottom: true);
            return;
        }

        DrawTileObject(spriteBatch, tileTexture, tileData, inner);
    }

    private static void DrawTileObject(
        SpriteBatch spriteBatch,
        Texture2D texture,
        TileObjectData tileData,
        Rectangle inner)
    {
        var coordinateWidth = Math.Max(1, tileData.CoordinateWidth);
        var coordinatePadding = Math.Max(0, tileData.CoordinatePadding);
        var rowHeights = tileData.CoordinateHeights;
        if (rowHeights is null || rowHeights.Length < tileData.Height)
        {
            return;
        }

        var contentWidth = coordinateWidth * tileData.Width;
        var contentHeight = rowHeights.Take(tileData.Height).Sum();
        if (contentWidth <= 0 || contentHeight <= 0)
        {
            return;
        }

        var availableScale = MathF.Min(inner.Width / (float)contentWidth, inner.Height / (float)contentHeight);
        var scale = availableScale >= 1f
            ? MathF.Max(1f, MathF.Floor(availableScale))
            : availableScale;
        var drawWidth = contentWidth * scale;
        var drawHeight = contentHeight * scale;
        var drawLeft = inner.Center.X - drawWidth * 0.5f;
        var drawTop = inner.Bottom - drawHeight;
        var contentY = 0;
        var sourceY = 0;

        for (var row = 0; row < tileData.Height; row++)
        {
            var rowHeight = rowHeights[row];
            for (var column = 0; column < tileData.Width; column++)
            {
                var sourceX = column * (coordinateWidth + coordinatePadding);
                var source = new Rectangle(sourceX, sourceY, coordinateWidth, rowHeight);
                if (source.Right > texture.Width || source.Bottom > texture.Height)
                {
                    continue;
                }

                var left = (int)MathF.Floor(drawLeft + column * coordinateWidth * scale);
                var right = (int)MathF.Ceiling(drawLeft + (column + 1) * coordinateWidth * scale);
                var top = (int)MathF.Floor(drawTop + contentY * scale);
                var bottom = (int)MathF.Ceiling(drawTop + (contentY + rowHeight) * scale);
                if (scale < 1f)
                {
                    right += column + 1 < tileData.Width ? 1 : 0;
                    bottom += row + 1 < tileData.Height ? 1 : 0;
                }
                spriteBatch.Draw(
                    texture,
                    new Rectangle(left, top, Math.Max(1, right - left), Math.Max(1, bottom - top)),
                    source,
                    Color.White);
            }

            contentY += rowHeight;
            sourceY += rowHeight + coordinatePadding;
        }
    }

    private static void DrawAchievementIcon(SpriteBatch spriteBatch, Rectangle inner, string achievementId)
    {
        if (string.IsNullOrWhiteSpace(achievementId))
        {
            return;
        }

        var iconTexture = Main.Assets.Request<Texture2D>(JournalUiTextures.Achievements).Value;
        var sourceRectangle = GetAchievementSourceRectangle(iconTexture, achievementId);
        if (sourceRectangle.Width <= 0 || sourceRectangle.Height <= 0)
        {
            return;
        }

        DrawTexture(spriteBatch, iconTexture, sourceRectangle, inner, anchorBottom: false);
    }

    private static Rectangle GetAchievementSourceRectangle(Texture2D texture, string achievementId)
    {
        var iconIndex = Main.Achievements.GetIconIndex(achievementId);
        if (iconIndex < 0 || texture.Width < JournalUiMetrics.AchievementIconSize || texture.Height < JournalUiMetrics.AchievementIconSize)
        {
            return Rectangle.Empty;
        }

        var columns = texture.Width / JournalUiMetrics.AchievementIconSize;
        if (columns <= 0)
        {
            return Rectangle.Empty;
        }

        return new Rectangle(
            (iconIndex % columns) * JournalUiMetrics.AchievementIconSize,
            (iconIndex / columns) * JournalUiMetrics.AchievementIconSize,
            JournalUiMetrics.AchievementIconSize,
            JournalUiMetrics.AchievementIconSize);
    }

    private static void DrawTexture(
        SpriteBatch spriteBatch,
        Texture2D texture,
        Rectangle sourceRectangle,
        Rectangle inner,
        bool anchorBottom,
        Vector2? center = null)
    {
        if (sourceRectangle.Width <= 0 || sourceRectangle.Height <= 0)
        {
            return;
        }
        var scale = MathF.Min(inner.Width / (float)sourceRectangle.Width, inner.Height / (float)sourceRectangle.Height);
        var position = anchorBottom
            ? new Vector2(inner.Center.X, inner.Bottom)
            : inner.Center.ToVector2();
        var origin = anchorBottom
            ? new Vector2(sourceRectangle.Width * 0.5f, sourceRectangle.Height)
            : center ?? sourceRectangle.Size() * 0.5f;

        spriteBatch.Draw(
            texture,
            position,
            sourceRectangle,
            Color.White,
            0f,
            origin,
            scale,
            SpriteEffects.None,
            0f);
    }

    private static Rectangle GetBestiaryFilterSourceRectangle(Texture2D texture, int frame)
    {
        var frameWidth = texture.Width / JournalUiMetrics.BestiaryFilterIconColumns;
        var frameHeight = texture.Height / JournalUiMetrics.BestiaryFilterIconRows;
        var frameX = frame % JournalUiMetrics.BestiaryFilterIconColumns;
        var frameY = frame / JournalUiMetrics.BestiaryFilterIconColumns;

        return new Rectangle(frameX * frameWidth, frameY * frameHeight, frameWidth, frameHeight);
    }

    private void DrawTokenFrame(SpriteBatch spriteBatch, Rectangle bounds)
    {
        if (_data.Kind is JournalSourceTokenKind.Bestiary
            or JournalSourceTokenKind.Texture)
        {
            DrawConditionTokenFrame(spriteBatch, bounds);
            return;
        }

        JournalItemSlotRenderer.DrawBackground(
            spriteBatch,
            bounds,
            JournalUiTheme.ItemSlotDefaultAccent,
            IsMouseHovering);
    }

    private void DrawConditionTokenFrame(SpriteBatch spriteBatch, Rectangle bounds)
    {
        var bestiary = _data.Kind == JournalSourceTokenKind.Bestiary;
        var tint = JournalUiTheme.GetSourceTokenTint(bestiary, IsMouseHovering);
        var frameTexture = ModContent.Request<Texture2D>(
            JournalUiTextures.SourceTokenConditionFrame).Value;
        if (JournalUiTheme.DrawDropShadows)
        {
            var shadow = bounds;
            shadow.Offset(1, 1);
            spriteBatch.Draw(frameTexture, shadow, JournalUiTheme.SourceTokenShadow);
        }

        spriteBatch.Draw(frameTexture, bounds, tint);
    }
}
