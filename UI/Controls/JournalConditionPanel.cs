namespace ProgressionJournal.UI.Controls;

public sealed class JournalConditionPanel : JournalVolumetricPanel
{
    public JournalConditionPanel()
    {
        SetPadding(0f);
        BackgroundColor = JournalUiTheme.ConditionPanel.Background;
        BorderColor = JournalUiTheme.ConditionPanel.Border;
        PreservePalette = true;
        FrameTextureOverridePath = JournalUiTextures.ConditionPanelFrame;
    }
}
