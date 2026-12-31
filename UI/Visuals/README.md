# UI Visuals

This folder contains visual-only UI code. Screen behavior, input handling, data
selection, and layout composition remain under `UI/Controls`, `UI/Composition`,
and `UI/States`.

Namespaces mirror the folder structure:

- `ProgressionJournal.UI.Visuals.Styles`
- `ProgressionJournal.UI.Visuals.Renderers`
- `ProgressionJournal.UI.Visuals.Elements`

## Styles

The `JournalUiTheme` partial class groups colors and state-dependent tints by component.
Controls pass the current state to the theme and renderers draw the resulting colors.

| File in `Styles/` | What to edit |
| --- | --- |
| `JournalUiTheme.cs` | Base colors, recommendations, classes, categories, chat and export progress |
| `JournalUiTheme.Buttons.cs` | Buttons, tabs, icons, toggles, class cards and hover effects |
| `JournalUiTheme.Panels.cs` | Panels, sources, headers, input, scrolling, overlays and tooltips |
| `JournalUiTheme.Slots.cs` | Item slots, stack counts, markers and badges |
| `JournalUiMetrics.cs` | Dimensions, spacing, text and icon scales, frame corners |
| `JournalUiTextures.cs` | Texture paths shared by controls and renderers |

`JournalProfileSystem.PostSetupContent` preloads textures under `Assets/UI`.
Renderers should reuse those assets. Use `Color.White` directly for untinted
textures and `Color.Transparent` to suppress built-in panel drawing.

## Renderers

- `Renderers/JournalItemSlotRenderer.cs`: volumetric item slots and markers.
- `Renderers/JournalProgressionToggleRenderer.cs`: progression mode indicator.
- `Renderers/JournalStageButtonRenderer.cs`: progression-stage plaques.
- `Renderers/JournalClassCardRenderer.cs`: volumetric class-selection cards.
- `Renderers/JournalVolumetricPanelRenderer.cs`: shared panel frame, bevel, and shadow.
- `Renderers/JournalSourceCardRenderer.cs`: Bestiary-style source card background.

## Elements

- `Elements/JournalVolumetricPanel.cs`: panel wrapper using the shared renderer.
- `Elements/JournalCategoryHeader.cs`: item-category heading visuals.
- `Elements/JournalConditionAlertIcon.cs`: condition warning icon.
- `Elements/JournalDimOverlay.cs`: modal dimming layer.
- `Elements/JournalRecommendationHeader.cs`: recommendation block title plaque.
- `Elements/JournalSourceCard.cs`: source card visual element.
- `Elements/JournalSourceSectionHeader.cs`: source-section heading visuals.
