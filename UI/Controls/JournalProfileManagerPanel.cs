using ProgressionJournal.Systems;
using Terraria.GameContent.UI.Elements;
using Terraria.Localization;
using Terraria.UI;
using static ProgressionJournal.UI.Visuals.Styles.JournalUiMetrics.ProfileManager;

namespace ProgressionJournal.UI.Controls;

public sealed class JournalProfileManagerPanel : JournalVolumetricPanel
{
    private readonly UIList _profileList;
    private readonly UIScrollbar _profileScrollbar;

    public JournalProfileManagerPanel()
    {
        SetPadding(0f);
        BackgroundColor = JournalUiTheme.WindowBackground;
        BorderColor = JournalUiTheme.RootBorder;

        _profileList = new JournalSmoothScrollList { ListPadding = 6f };
        _profileScrollbar = new JournalScrollbar();
        _profileList.SetScrollbar(_profileScrollbar);
    }

    public void Refresh(JournalSystem system)
    {
        RemoveAllChildren();
        _profileList.Clear();

        var title = new UIText(Language.GetTextValue("Mods.ProgressionJournal.UI.ProfileManagerTitle"), JournalUiMetrics.ProfileTitleScale, true)
        {
            HAlign = 0.5f,
            TextColor = JournalUiTheme.RootTitleText
        };
        title.Top.Set(12f, 0f);
        Append(title);

        var closeButton = JournalUiElementFactory.CreateIconButton(
            JournalUiTextures.Close,
            JournalUiMetrics.ProfileCloseSize,
            JournalUiMetrics.ProfileCloseSize,
            system.CloseProfileManager,
            JournalUiMetrics.ProfileCloseScale);
        closeButton.Left.Set(-44f, 1f);
        closeButton.Top.Set(52f, 0f);
        closeButton.SetHoverText(Language.GetTextValue("Mods.ProgressionJournal.UI.ProfileClose"));
        Append(closeButton);

        _profileList.Left.Set(20f, 0f);
        _profileList.Top.Set(112f, 0f);
        _profileList.Width.Set(-62f, 1f);
        _profileList.Height.Set(-(132f + WarningAreaHeight), 1f);
        Append(_profileList);

        _profileScrollbar.Left.Set(-32f, 1f);
        _profileScrollbar.Top.Set(112f, 0f);
        _profileScrollbar.Width.Set(20f, 0f);
        _profileScrollbar.Height.Set(-(132f + WarningAreaHeight), 1f);
        Append(_profileScrollbar);

        var activeId = JournalProfileRegistry.Active.Id;
        foreach (var profile in JournalProfileRegistry.All)
        {
            var active = string.Equals(profile.Id, activeId, StringComparison.OrdinalIgnoreCase);
            var warning = profile.HasVersionMismatch
                ? $"  {Language.GetTextValue("Mods.ProgressionJournal.UI.ProfileVersionWarning")}"
                : string.Empty;
            var profileIcon = JournalProfileIconResolver.GetIcon(profile);
            var button = JournalUiElementFactory.CreateIconTextButton(
                profileIcon.Texture,
                $"{profile.DisplayName}{warning}",
                0f,
                JournalUiMetrics.ProfileEntryHeight,
                () => system.SelectProfile(profile.Id),
                JournalUiMetrics.ProfileEntryScale,
                profileIcon.SourceRectangle);
            button.Width.Set(0f, 1f);
            button.EnableProfileFrame(active);
            button.SetStyle(JournalUiTheme.GetProfileButtonStyle(active));
            _profileList.Add(button);
        }

        AppendProfileWarning();
    }

    private void AppendProfileWarning()
    {
        const float horizontalInset = WarningHorizontalInset;

        var warningContainer = new UIElement();
        warningContainer.Left.Set(horizontalInset, 0f);
        warningContainer.Top.Set(-WarningAreaHeight, 1f);
        warningContainer.Width.Set(-(horizontalInset * 2f), 1f);
        warningContainer.Height.Set(WarningAreaHeight - 12f, 0f);
        Append(warningContainer);

        var alertIcon = new JournalConditionAlertIcon
        {
            HAlign = 0.5f
        };
        warningContainer.Append(alertIcon);

        var maxTextWidth = MathF.Max(
            1f,
            Width.Pixels - horizontalInset * 4f);
        var lines = JournalTextUtilities.WrapToPixelWidth(
            Language.GetTextValue("Mods.ProgressionJournal.UI.ProfileManagerWarning"),
            maxTextWidth,
            WarningTextScale);

        var top = alertIcon.Height.Pixels;
        foreach (var line in lines)
        {
            var warningText = new UIText(line, WarningTextScale)
            {
                HAlign = 0.5f,
                TextColor = JournalUiTheme.SectionHeaderText
            };
            warningText.Top.Set(top, 0f);
            warningContainer.Append(warningText);
            top += WarningLineHeight;
        }
    }
}
